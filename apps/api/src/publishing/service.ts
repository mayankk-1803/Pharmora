import { listedPhotos, medicineCount } from "../websites/directory";
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { z } from "zod";
import { Store } from "../auth/store";
import { ComplianceService } from "../compliance/service";
import {
  audit,
  InputError,
  objectId,
  parse,
  pharmacy,
  stale,
  type Owner,
} from "../management/scope";
import { completion } from "../management/profile";
import { hash, paging } from "../inventory/rules";
import { valid } from "../onboarding/identifiers";
import { restore } from "../themes/design";
import {
  checked,
  credentialFilter,
  resolveImages,
  slots,
} from "./configuration";

const slug = z
  .string()
  .max(80)
  .refine(
    valid,
    "Use a non-reserved lowercase address with letters, digits and single hyphens.",
  );
export const slugQuery = z.strictObject({ slug });
export const confirm = z.strictObject({
  revision: z.int().nonnegative(),
  confirm: z.literal(true),
});
export const publish = confirm.extend({
  review: z.string().regex(/^[a-f0-9]{64}$/),
});
export const rename = confirm.extend({ slug });
export const revoke = confirm.extend({ slot: z.enum(slots) });
const conflict = () =>
  new InputError("slug", "This address is already reserved.", 409);
const duplicate = (e: unknown) =>
  e instanceof Error && "code" in e && e.code === 11000;
type Operation = "publish" | "updates" | "rollback";
@Injectable()
export class Publishing {
  constructor(
    private db: Store,
    private compliance: ComplianceService,
  ) {}
  private async site(o: Owner) {
    const row = await this.db.websites.findOne(o.scope).lean();
    if (!row) throw new NotFoundException();
    return row;
  }
  private async version(o: Owner, websiteId: string, id: string) {
    const row = await this.db.versions
      .findOne({ ...o.scope, websiteId, _id: objectId(id) })
      .lean();
    if (!row) throw new NotFoundException();
    return row;
  }
  private async state(o: Owner) {
    const site = await this.site(o);
    const p = await this.db.pharmacies.findOne(pharmacy(o)).lean();
    if (
      !p ||
      !(await this.db.tenants.exists({
        _id: o.scope.tenantId,
        status: "ACTIVE",
      })) ||
      !(await this.db.memberships.exists({
        tenantId: o.scope.tenantId,
        userId: o.userId,
        role: "PHARMACY_OWNER",
        status: "ACTIVE",
      }))
    )
      throw new ForbiddenException();
    const theme = await this.db.themes
      .findOne({ ...o.scope, _id: site.themeId })
      .lean();
    if (!theme) throw new NotFoundException();
    const draft = checked(theme.draft ?? restore(theme));
    const revision = site.publicationRevision ?? 0;
    const current = site.currentVersionId
      ? await this.version(o, String(site._id), String(site.currentVersionId))
      : null;
    const licences = await this.db.licences
      .find({ ...o.scope, archivedAt: null })
      .sort({ _id: 1 })
      .select(
        "version publicVersion mediaRevision status due validity updatedAt",
      )
      .lean();
    const people = await this.db.pharmacists
      .find({ ...o.scope, archivedAt: null })
      .sort({ _id: 1 })
      .select(
        "version publicVersion mediaRevision status due validity updatedAt",
      )
      .lean();
    // Only include derivatives for currently approved, displayable records.
    const credentialImages = (
      await Promise.all(
        (["licences", "pharmacists"] as const).map(async (kind) => {
          const staff = kind === "pharmacists";
          const owners = await this.db[kind].distinct("_id", {
            ...o.scope,
            ...credentialFilter(staff),
          });
          if (!owners.length) return [];
          return this.db.assets
            .find({
              ...o.scope,
              kind,
              owner: { $in: owners.map(String) },
              slot: { $in: ["website", staff ? "photo" : "certificate"] },
              phase: "ATTACHED",
              publicThumbnail: { $type: "string" },
              $or: [
                { credentialApproval: { $type: "string" } },
                { credentialApproval: { $exists: false } },
              ],
            })
            .select("credentialApproval")
            .lean();
        }),
      )
    ).flat();
    const approvals = credentialImages
      .map((i) => i.credentialApproval)
      .filter((id) => id !== "website")
      .filter((id): id is string => typeof id === "string" && id.length > 0)
      .sort();
    const token = hash([
      approvals,
      o.scope,
      licences,
      people,
      site._id,
      revision,
      site.status,
      site.updatedAt,
      site.contentVersion,
      p.slug,
      p.profileVersion,
      p.mediaRevision,
      p.primaryPharmacist,
      theme.draftRevision,
      draft,
    ]);
    return {
      site,
      p,
      theme,
      draft,
      revision,
      current,
      token,
      approvals,
      credentialImages,
      licences,
      people,
    };
  }
  async status(o: Owner) {
    const {
      site,
      p,
      theme,
      draft,
      revision,
      current,
      approvals,
      credentialImages,
      licences,
      people,
    } = await this.state(o);
    const aliases = await this.db.aliases
      .find({ ...o.scope, retiredAt: { $type: "date" } })
      .sort({ retiredAt: -1 })
      .select("slug retiredAt -_id")
      .lean();
    const [
      photos,
      listed,
      hidden,
      approvedLicences,
      approvedStaff,
      images,
      logo,
    ] = await Promise.all([
      listedPhotos(this.db, o.scope),
      medicineCount(this.db, o.scope),
      this.db.inventory.countDocuments({
        ...o.scope,
        archivedAt: null,
        visible: false,
      }),
      this.db.licences.countDocuments({
        ...o.scope,
        ...credentialFilter(false),
      }),
      this.db.pharmacists.countDocuments({
        ...o.scope,
        ...credentialFilter(true),
      }),
      draft
        ? resolveImages(this.db, o.scope, String(site.themeId), draft, false)
        : {},
      this.db.assets
        .findOne({
          ...o.scope,
          owner: p._id,
          kind: "profile",
          slot: "logo",
          phase: "ATTACHED",
        })
        .select("+publicThumbnail")
        .lean(),
    ]);
    const last = current
      ? checked(current.publishedConfiguration, current.draftRevision)
      : null;
    const pending = approvals.filter(
      (id) => !current?.credentialApprovals?.includes(id),
    ).length;
    const selected = slots.filter((k) => k in images);
    const approvedDesignImages = draft
      ? await resolveImages(this.db, o.scope, String(site.themeId), draft, true)
      : {};
    const pendingImages =
      pending + selected.filter((k) => draft?.[k] !== last?.[k]).length;
    const designChanged = hash(last) !== hash(draft);
    const latest = Math.max(
      ...[
        theme.updatedAt,
        site.updatedAt,
        p.updatedAt,
        ...[...licences, ...people].map((r) => r.updatedAt),
      ].map((d) => (d ? new Date(d).getTime() : 0)),
    );
    return {
      overview: {
        listed,
        hidden,
        approvedLicences,
        approvedStaff,
        approvedImages:
          credentialImages.length +
          photos +
          Object.keys(approvedDesignImages).length +
          Number(!!logo?.publicThumbnail),
        pendingImages,
        pendingRecords: [...licences, ...people].filter(
          (r) => r.status === "ACTIVE" && r.version !== r.publicVersion,
        ).length,
        updated: latest || null,
        designChanged,
        qrSaved: !!site.qrRevision,
        logo: logo?.publicThumbnail,
      },
      status: site.status,
      slug: p.slug,
      revision,
      aliases,
      version: site.versionNumber ?? 0,
      publishedAt: site.publishedAt ?? current?.publishedAt ?? null,
      draftRevision: theme.draftRevision ?? 0,
      pendingCredentialImages: pending,
      changed: !current || pending > 0 || designChanged,
    };
  }
  async readiness(o: Owner, source?: string) {
    const { site, p, draft, theme, token, revision } = await this.state(o);
    const previous = source
      ? await this.version(o, String(site._id), source)
      : null;
    const config = previous
      ? checked(previous.publishedConfiguration, previous.draftRevision)
      : draft;
    const checks = await this.compliance.publication(o);
    const missing = completion(p).missing;
    const images: import("../../../../packages/types/studio").Images = config
      ? await resolveImages(
          this.db,
          o.scope,
          String(site.themeId),
          config,
          !!previous,
        )
      : {};
    if (images.logo) {
      const logo = checks.find((c) => c.code === "LOGO");
      if (logo) logo.ok = true;
    }
    const add = (code: string, label: string, ok: boolean, hint: string) =>
      checks.push({ code, label, ok, hint, required: true });
    add(
      "STATUS",
      "Website can be activated",
      site.status !== "SUSPENDED" && valid(p.slug),
      "Suspended sites cannot be activated. Check your website address.",
    );
    add(
      "DETAILS",
      "Required profile fields",
      !missing.length,
      "Complete " + missing.join(", ") + ".",
    );
    add(
      "THEME",
      "Valid website design",
      !!config,
      "Save a valid theme in Website Studio.",
    );
    add(
      "IMAGES",
      "Selected images available",
      !!config && slots.every((k) => !config[k] || images[k]),
      "Replace missing or revoked images in Studio.",
    );
    add(
      "LICENCE",
      "Current approved drug licence",
      !!(await this.db.licences.exists({
        ...o.scope,
        ...credentialFilter(false),
      })),
      "Review active licence dates and display approval.",
    );
    add(
      "STAFF",
      "Current approved pharmacist",
      !!(await this.db.pharmacists.exists({
        ...o.scope,
        ...credentialFilter(true),
      })),
      "Review active pharmacist dates and display approval.",
    );
    if (previous)
      add(
        "EARLIER",
        "Previous publication",
        previous.versionNumber < (site.versionNumber ?? 0) &&
          site.status === "PUBLISHED",
        "Restore an earlier version of a live site.",
      );
    const ready = checks.every((c) => !c.required || c.ok);
    const review = hash([token, source ?? "", config, checks, images]);
    return {
      revision,
      review,
      ready,
      checks,
      preview: config
        ? {
            design: config,
            images,
            revision: previous?.draftRevision ?? theme.draftRevision ?? 0,
          }
        : null,
      token,
    };
  }
  private async write(
    o: Owner,
    revision: number,
    changes: Record<string, unknown>,
  ) {
    const result = await this.db.websites.updateOne(
      {
        ...o.scope,
        status: { $ne: "SUSPENDED" },
        $expr: { $eq: [{ $ifNull: ["$publicationRevision", 0] }, revision] },
      },
      { $set: changes, $inc: { publicationRevision: 1 } },
    );
    if (!result.matchedCount) throw stale();
  }
  async activate(o: Owner, kind: Operation, input: unknown, source?: string) {
    const dto = parse(publish, input);
    const result = await this.readiness(o, source);
    if (dto.revision !== result.revision || dto.review !== result.review)
      throw stale();
    if (!result.ready || !result.preview)
      throw new InputError(
        "readiness",
        "Resolve publication blockers before continuing.",
        400,
        "PUBLISHING_BLOCKED",
      );
    const configuration = result.preview.design;
    try {
      return await this.db.connection.transaction(async () => {
        const { site, token, revision, theme, approvals } = await this.state(o);
        if (
          token !== result.token ||
          site.status === "SUSPENDED" ||
          (kind === "publish"
            ? site.status === "PUBLISHED"
            : site.status !== "PUBLISHED")
        )
          throw stale();
        if (
          !(await this.db.licences.exists({
            ...o.scope,
            ...credentialFilter(false),
          })) ||
          !(await this.db.pharmacists.exists({
            ...o.scope,
            ...credentialFilter(true),
          }))
        )
          throw stale();
        const locked = await this.db.themes.updateOne(
          { ...o.scope, _id: site.themeId },
          { $inc: { publicationLock: 1 } },
          { timestamps: false },
        );
        if (!locked.matchedCount) throw stale();
        for (const slot of slots) {
          if (!configuration[slot]) continue;
          const selected = await this.db.assets.updateOne(
            {
              ...o.scope,
              _id: configuration[slot],
              kind: "theme",
              slot,
              owner: site.themeId,
              phase: "ATTACHED",
              providerId: { $type: "string" },
              publicThumbnail: { $type: "string" },
              publicationApproved: source ? true : { $ne: false },
            },
            { $set: { publicationApproved: true } },
          );
          if (!selected.matchedCount) throw stale();
        }
        const versionNumber = (site.versionNumber ?? 0) + 1,
          publishedAt = new Date();
        const row = await this.db.versions.create({
          ...o.scope,
          websiteId: site._id,
          versionNumber,
          publishedConfiguration: configuration,
          credentialApprovals: source
            ? ((await this.version(o, String(site._id), source))
                .credentialApprovals ?? [])
            : approvals,
          publishedBy: o.userId,
          publishedAt,
          previousVersionId: site.currentVersionId ?? null,
          restoredFrom: source ?? null,
          draftRevision: source
            ? result.preview!.revision
            : (theme.draftRevision ?? 0),
        });
        await this.write(o, revision, {
          status: "PUBLISHED",
          publishedAt,
          versionNumber,
          currentVersionId: row._id,
        });
        await audit(
          this.db,
          o,
          kind === "rollback"
            ? "WEBSITE_ROLLED_BACK"
            : kind === "updates"
              ? "WEBSITE_UPDATED"
              : "WEBSITE_PUBLISHED",
          "websiteVersion",
          String(row._id),
        );
        return { versionNumber, publishedAt };
      });
    } catch (e) {
      if (duplicate(e)) throw stale();
      throw e;
    }
  }
  async unpublish(o: Owner, input: unknown) {
    const { revision } = parse(confirm, input);
    return this.db.connection.transaction(async () => {
      const site = await this.site(o);
      if (site.status !== "PUBLISHED") throw stale();
      await this.write(o, revision, { status: "UNPUBLISHED" });
      await audit(
        this.db,
        o,
        "WEBSITE_UNPUBLISHED",
        "website",
        String(site._id),
      );
      return { status: "UNPUBLISHED" };
    });
  }
  async history(o: Owner, q: unknown) {
    const { page, limit } = parse(paging, q),
      site = await this.site(o);
    const rows = await this.db.versions
      .find({ ...o.scope, websiteId: site._id })
      .sort({ versionNumber: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select(
        "versionNumber publishedAt publishedBy previousVersionId restoredFrom publishedConfiguration.preset draftRevision",
      )
      .lean();
    return rows.map((r) => ({
      id: String(r._id),
      version: r.versionNumber,
      publishedAt: r.publishedAt,
      publishedBy: r.publishedBy,
      previousVersionId: r.previousVersionId,
      restoredFrom: r.restoredFrom,
      preset: r.publishedConfiguration?.preset,
      draftRevision: r.draftRevision,
      current:
        site.status === "PUBLISHED" &&
        String(site.currentVersionId) === String(r._id),
    }));
  }
  async details(o: Owner, id: string) {
    const site = await this.site(o),
      row = await this.version(o, String(site._id), id);
    const review = await this.readiness(o, id);
    return {
      version: row.versionNumber,
      publishedAt: row.publishedAt,
      publishedBy: row.publishedBy,
      previousVersionId: row.previousVersionId,
      restoredFrom: row.restoredFrom,
      current:
        site.status === "PUBLISHED" && String(site.currentVersionId) === id,
      ...review,
    };
  }
  async revoke(o: Owner, id: string, input: unknown) {
    const { slot, revision } = parse(revoke, input);
    return this.db.connection.transaction(async () => {
      const { site, draft } = await this.state(o);
      const row = await this.version(o, String(site._id), id);
      const asset = checked(row.publishedConfiguration)?.[slot];
      if (!asset) throw new NotFoundException();
      const changed = await this.db.assets.updateOne(
        {
          ...o.scope,
          kind: "theme",
          slot,
          _id: asset,
          owner: site.themeId,
          phase: "ATTACHED",
          publicationApproved: true,
        },
        {
          $set: {
            publicationApproved: false,
            ...(draft?.[slot] === asset
              ? {}
              : { phase: "DELETE", retryAt: new Date() }),
          },
        },
      );
      if (!changed.matchedCount) throw stale();
      await this.write(o, revision, { updatedAt: new Date() });
      await audit(this.db, o, "WEBSITE_IMAGE_REVOKED", "websiteVersion", id, [
        slot,
      ]);
      return { revoked: true };
    });
  }
  async availability(input: unknown) {
    const { slug } = parse(slugQuery, input);
    return {
      slug,
      available:
        !(await this.db.pharmacies.exists({ slug })) &&
        !(await this.db.aliases.exists({ slug })),
    };
  }
  async rename(o: Owner, input: unknown) {
    const { slug, revision } = parse(rename, input);
    try {
      return await this.db.connection.transaction(async () => {
        const { p } = await this.state(o);
        if (!(await this.availability({ slug })).available) throw conflict();
        await this.db.aliases.updateOne(
          { ...o.scope, slug: p.slug },
          { $set: { retiredAt: new Date() } },
          { upsert: true },
        );
        await this.db.aliases.create({ ...o.scope, slug });
        const changed = await this.db.pharmacies.updateOne(
          { ...pharmacy(o), slug: p.slug },
          { $set: { slug } },
        );
        if (!changed.matchedCount) throw stale();
        await this.write(o, revision, { updatedAt: new Date() });
        await audit(
          this.db,
          o,
          "WEBSITE_SLUG_CHANGED",
          "pharmacy",
          o.scope.pharmacyId,
          ["slug"],
        );
        return { slug };
      });
    } catch (e) {
      if (duplicate(e)) throw conflict();
      throw e;
    }
  }
}
