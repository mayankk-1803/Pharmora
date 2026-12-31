import { published, thumbnail as validImage } from "./service";
import { credentialFilter } from "../publishing/configuration";
import { browse } from "../inventory/queries";
import { randomUUID } from "node:crypto";
import { Injectable, NotFoundException } from "@nestjs/common";
import { smallImage, masks, derivative } from "./preview";
import { z } from "zod";
import { Store } from "../auth/store";
import { Cloud } from "../media/cloud";
import { text, whatsappEnabled, whatsappNumber } from "../management/profile";
import {
  parse,
  pharmacy,
  stale,
  audit,
  type Owner,
  InputError,
} from "../management/scope";
import { paging, version } from "../inventory/rules";
import type {
  DisplaySettings,
  DisplayChoice,
} from "../../../../packages/types/website";
import type { StockPage } from "../../../../packages/types/inventory";
const names = z.array(text(80).min(1)).max(20);
const common = { version, mediaRevision: version };
const profile = z.strictObject({
  ...common,
  kind: z.literal("profile"),
  profileVersion: version,
  about: z.boolean(),
  whatsapp: z.boolean(),
  services: names,
  servicesHi: z.array(text(80)).max(20).optional(),
  facilitiesHi: z.array(text(80)).max(20).optional(),
  facilities: names,
  logo: z.boolean(),
});
const entry = z.strictObject({
  ...common,
  kind: z.enum(["licences", "pharmacists"]),
  id: z.string().regex(/^[a-f0-9]{24}$/),
  approved: z.boolean(),
  holder: z.boolean().optional(),
  intro: z
    .string()
    .max(500)
    .regex(/^[^<>]*$/)
    .optional(),
  photo: z.boolean(),
  consent: z.boolean().optional(),
  boxes: masks.optional(),
  asset: z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .optional(),
});
const choice = paging.extend({
  id: entry.shape.id.optional(),
  kind: z.enum(["licences", "pharmacists"]),
});
const mediaVersion = (n: number) =>
  n
    ? { mediaRevision: n }
    : { $or: [{ mediaRevision: 0 }, { mediaRevision: { $exists: false } }] };
@Injectable()
export class DisplayService {
  constructor(
    private db: Store,
    private cloud: Cloud,
  ) {}
  async settings(o: Owner): Promise<DisplaySettings> {
    const [p, w, logo] = await Promise.all([
      this.db.pharmacies
        .findOne(pharmacy(o))
        .select(
          "profileVersion mediaRevision whatsapp whatsappUseBusiness businessPhone",
        )
        .lean(),
      this.db.websites
        .findOne(o.scope)
        .select(
          "services facilities servicesHi facilitiesHi aboutVersion whatsappVersion contentVersion",
        )
        .lean(),
      this.db.assets
        .findOne({
          ...o.scope,
          kind: "profile",
          owner: o.scope.pharmacyId,
          slot: "logo",
          phase: "ATTACHED" as const,
        })
        .select("_id +publicThumbnail")
        .lean(),
    ]);
    if (!p || !w) throw new NotFoundException();
    const v = p.profileVersion ?? 0;
    return {
      profileVersion: v,
      version: w.contentVersion ?? 0,
      about: w.aboutVersion === v,
      whatsapp: whatsappEnabled(p, w.whatsappVersion) && !!whatsappNumber(p),
      hasWhatsapp: !!whatsappNumber(p),
      logo: !!logo?.publicThumbnail,
      hasLogo: !!logo,
      mediaRevision: p.mediaRevision ?? 0,
      services: w.services ?? [],
      servicesHi: w.servicesHi ?? [],
      facilitiesHi: w.facilitiesHi ?? [],
      facilities: w.facilities ?? [],
    };
  }
  async medicines(o: Owner, input: unknown) {
    const query = parse(
      paging.extend({
        q: text(80).default(""),
        filter: z.enum(["visible", "hidden"]).optional(),
      }),
      input,
    );
    const active = { ...o.scope, archivedAt: null };
    const [page, total, shown] = await Promise.all([
      browse(this.db, o.scope, false, query),
      this.db.inventory.countDocuments(active),
      this.db.inventory.countDocuments({ ...active, visible: true }),
    ]);
    return {
      ...page,
      active: total,
      shown,
      items: page.items.flatMap((item) =>
        "medicine" in item && !item.medicine.archivedAt
          ? [
              {
                id: item.id,
                version: item.version,
                visible: !!item.visible,
                status: item.status,
                name: item.medicine.name,
                generic: item.medicine.generic,
                manufacturer: item.medicine.manufacturer,
                form: item.medicine.form,
              },
            ]
          : [],
      ),
    };
  }
  async visibility(o: Owner, input: unknown) {
    const { visible, rows } = parse(
      z.strictObject({
        visible: z.boolean(),
        rows: z
          .array(
            z.strictObject({ id: z.string().regex(/^[a-f0-9]{24}$/), version }),
          )
          .min(1)
          .max(50),
      }),
      input,
    );
    return this.db.connection.transaction(async () => {
      for (const row of rows) {
        const item = await this.db.inventory
          .findOneAndUpdate(
            {
              ...o.scope,
              _id: row.id,
              version: row.version,
              archivedAt: null,
              visible: { $ne: visible },
            },
            { $set: { visible }, $inc: { version: 1 } },
          )
          .select("medicineId");
        if (
          !item ||
          !(await this.db.medicines.exists({
            ...o.scope,
            _id: item.medicineId,
            archivedAt: null,
          }))
        )
          throw stale();
        await audit(this.db, o, "VISIBILITY_UPDATED", "inventory", row.id, [
          "visible",
          visible ? "shown" : "hidden",
        ]);
      }
      return { changed: rows.length };
    });
  }
  async choices(o: Owner, input: unknown): Promise<StockPage<DisplayChoice>> {
    const { kind, page, limit, id } = parse(choice, input);
    const staff = kind === "pharmacists";
    const filter = {
      ...o.scope,
      archivedAt: null,
      ...(staff ? { status: "ACTIVE" } : {}),
      ...(id ? { _id: id } : {}),
    };
    const model = this.db[kind];
    const rows = await model
      .find(filter)
      .select(
        "name number category version publicVersion publicIntro publicHolderVersion mediaRevision",
      )
      .sort({ name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    const assets = await this.db.assets
      .find({
        ...o.scope,
        kind,
        slot: { $in: ["website", staff ? "photo" : "certificate"] },
        owner: { $in: rows.map((r) => r._id) },
        phase: "ATTACHED",
      })
      .sort({ slot: -1 })
      .select("owner credentialApproval +publicThumbnail")
      .lean();
    const site = await this.db.websites
      .findOne({ ...o.scope, ...published() })
      .select("currentVersionId")
      .lean();
    const live = site
      ? await this.db.versions
          .findOne({
            ...o.scope,
            websiteId: site._id,
            _id: site.currentVersionId,
          })
          .select("credentialApprovals")
          .lean()
      : null;
    const eligible = await model.distinct("_id", {
      ...o.scope,
      ...credentialFilter(staff),
      _id: { $in: rows.map((r) => r._id) },
    });
    return {
      page,
      limit,
      total: await model.countDocuments(filter),
      items: rows.map((r) => {
        const image = assets.find((a) => a.owner.equals(r._id));
        const approved = r.publicVersion === r.version;
        return {
          id: String(r._id),
          intro: staff && approved ? (r.publicIntro ?? undefined) : undefined,
          holder: !staff && approved && r.publicHolderVersion === r.version,
          label:
            (staff ? r.name : r.category + " · " + r.name) + " · " + r.number,
          version: r.version,
          mediaRevision: r.mediaRevision ?? 0,
          approved,
          hasPhoto: !!image,
          asset: image ? String(image._id) : undefined,
          photo: approved && !!image?.publicThumbnail,
          photoState:
            !image ||
            !validImage(image.publicThumbnail) ||
            !eligible.some((id) => String(id) === String(r._id))
              ? "hidden"
              : live &&
                  (image.credentialApproval === "website" ||
                    image.credentialApproval === undefined ||
                    (image.credentialApproval &&
                      live.credentialApprovals?.includes(
                        image.credentialApproval,
                      )))
                ? "published"
                : "awaiting",
        };
      }),
    };
  }
  async credentialStatus(o: Owner, asset: string) {
    const id = parse(z.string().regex(/^[a-f0-9]{24}$/), asset);
    const image = await this.db.assets
      .findOne({
        ...o.scope,
        _id: id,
        phase: "ATTACHED",
        $or: [
          { kind: { $in: ["licences", "pharmacists"] }, slot: "website" },
          { kind: "licences", slot: "certificate" },
          { kind: "pharmacists", slot: "photo" },
        ],
      })
      .select("kind owner credentialApproval +publicThumbnail +publicSmall")
      .lean();
    if (!image) throw new NotFoundException();
    const staff = image.kind === "pharmacists";
    const model = staff ? this.db.pharmacists : this.db.licences;
    const owner = { ...o.scope, _id: image.owner, archivedAt: null };
    const record = await model
      .findOne(owner)
      .select("version publicVersion")
      .lean();
    if (!record) throw new NotFoundException();
    const approved = record.version === record.publicVersion;
    const eligible =
      approved &&
      !!(await model.exists({ ...owner, ...credentialFilter(staff) }));
    const derivative =
      typeof image.publicThumbnail === "string"
        ? (validImage(image.publicThumbnail) ?? validImage(image.publicSmall))
        : undefined;
    const site = await this.db.websites
      .findOne({ ...o.scope, ...published() })
      .select("currentVersionId")
      .lean();
    const version = site
      ? await this.db.versions
          .findOne({
            ...o.scope,
            websiteId: site._id,
            _id: site.currentVersionId,
          })
          .select("credentialApprovals")
          .lean()
      : null;
    const live =
      version &&
      (image.credentialApproval === "website" ||
        image.credentialApproval === undefined ||
        (!!image.credentialApproval &&
          version.credentialApprovals?.includes(image.credentialApproval)));
    const status = derivative
      ? !eligible
        ? "hidden"
        : live
          ? "published"
          : "awaiting"
      : image.credentialApproval === null
        ? "hidden"
        : "private";
    return {
      approved,
      eligible,
      status,
      hasDerivative: !!derivative,
      src: derivative,
    };
  }
  async preview(o: Owner, body: unknown) {
    const d = parse(
      z.strictObject({
        asset: z.string().regex(/^[a-f0-9]{24}$/),
        kind: z.enum(["medicines", "licences", "pharmacists"]),
        boxes: masks,
        thumbnail: z.boolean().optional(),
        recordVersion: version.optional(),
        consent: z.boolean().optional(),
        action: z.enum(["preview", "approve", "revoke"]).default("preview"),
      }),
      body,
    );
    const query = {
      ...o.scope,
      _id: d.asset,
      kind: d.kind,
      slot:
        d.thumbnail && d.action === "preview" && d.kind !== "medicines"
          ? {
              $in: ["website", d.kind === "licences" ? "certificate" : "photo"],
            }
          : d.kind === "licences"
            ? "certificate"
            : "photo",
      phase: "ATTACHED" as const,
    };
    const image = await this.db.assets
      .findOne(query)
      .select("key bytes mime owner +publicThumbnail")
      .lean();
    if (!image) throw stale();

    if (d.thumbnail && d.action === "preview") {
      const src = image.publicThumbnail
        ? await smallImage(image.publicThumbnail)
        : await derivative(
            await this.cloud.get(image.key, image.bytes),
            image.mime === "application/pdf",
            160,
          );
      return { src, approved: !!image.publicThumbnail };
    }
    if (d.kind !== "medicines" && d.action !== "preview") {
      const record = await this.db[d.kind]
        .findOne({ ...o.scope, _id: image.owner, archivedAt: null })
        .select(
          "version mediaRevision publicVersion publicHolderVersion publicIntro",
        )
        .lean();
      if (!record || record.version !== d.recordVersion) throw stale();
      const publish = d.action === "approve";
      await this.save(o, {
        kind: d.kind,
        id: String(record._id),
        version: record.version,
        mediaRevision: record.mediaRevision ?? 0,
        consent: d.consent,
        approved: record.publicVersion === record.version,
        photo: publish,
        asset: d.asset,
        holder: record.publicHolderVersion === record.version,
        intro:
          record.publicVersion === record.version
            ? (record.publicIntro ?? undefined)
            : undefined,
        boxes: d.boxes,
      });
      return { src: null, approved: publish };
    }
    const src =
      d.action === "revoke"
        ? null
        : await derivative(
            await this.cloud.get(image.key, image.bytes),
            image.mime === "application/pdf",
            d.kind === "licences" ? 1440 : 600,
            d.kind === "licences" ? d.boxes : [],
          );
    if (d.action !== "preview")
      await this.db.connection.transaction(async () => {
        if (
          !(await this.db.medicines.exists({
            ...o.scope,
            _id: image.owner,
            archivedAt: null,
          }))
        )
          throw stale();
        if (
          !(
            await this.db.assets.updateOne(query, {
              $set: {
                publicThumbnail: src,
                publicSmall: await smallImage(src),
              },
            })
          ).matchedCount
        )
          throw stale();
        await audit(
          this.db,
          o,
          "WEBSITE_DISPLAY_UPDATED",
          d.kind,
          String(image.owner),
          [src ? "image-approved" : "image-hidden"],
        );
      });
    return {
      src,
      approved: d.action === "preview" ? !!image.publicThumbnail : !!src,
    };
  }
  async save(o: Owner, body: unknown) {
    const d = parse(z.union([profile, entry]), body);
    const owner = d.kind === "profile" ? o.scope.pharmacyId : d.id;
    const include = d.kind === "profile" ? d.logo : d.photo;
    if (d.kind !== "profile" && include && !d.consent)
      throw new InputError(
        "consent",
        "Confirm permission to share this image.",
      );
    if (
      d.kind !== "profile" &&
      include &&
      (!d.approved ||
        !(await this.db[d.kind].exists({
          ...o.scope,
          _id: d.id,
          version: d.version,
          ...credentialFilter(d.kind === "pharmacists"),
        })))
    )
      throw new InputError(
        "photo",
        "Approve an active, currently valid record first.",
      );
    const query = {
      ...o.scope,
      owner,
      kind: d.kind,
      slot:
        d.kind === "profile"
          ? "logo"
          : {
              $in: ["website", d.kind === "licences" ? "certificate" : "photo"],
            },
      phase: "ATTACHED" as const,
    };
    const image = await this.db.assets
      .findOne(query)
      .sort({ slot: -1 })
      .select("key bytes mime slot credentialApproval +publicThumbnail")
      .lean();
    if (include && !image) throw stale();
    if (d.kind !== "profile" && d.asset && d.asset !== String(image?._id))
      throw stale();
    let thumbnail = include ? image?.publicThumbnail : null;
    if (
      include &&
      image &&
      d.kind !== "profile" &&
      d.asset !== String(image._id)
    )
      throw stale();
    if (include && image?.slot === "website" && !thumbnail) throw stale();
    if (
      include &&
      image &&
      image.slot !== "website" &&
      (!thumbnail || d.kind === "licences")
    ) {
      thumbnail = await derivative(
        await this.cloud.get(image.key, image.bytes),
        image.mime === "application/pdf",
        d.kind === "profile" ? 160 : d.kind === "licences" ? 1440 : 600,
        d.kind === "licences" ? d.boxes : [],
      );
    }
    const unchanged =
      include && thumbnail && thumbnail === image?.publicThumbnail;
    // Keep the published identity of identical approved bytes, including pre-ID assets.
    const approvalUpdate =
      d.kind === "profile" || (unchanged && image?.credentialApproval !== null)
        ? {}
        : { credentialApproval: include ? randomUUID() : null };
    const publicSmall = await smallImage(thumbnail);
    return this.db.connection.transaction(async () => {
      const versionCheck =
        d.kind === "profile"
          ? d.version
            ? { contentVersion: d.version }
            : {
                $or: [
                  { contentVersion: 0 },
                  { contentVersion: { $exists: false } },
                ],
              }
          : {};
      const website = await this.db.websites
        .findOneAndUpdate(
          { ...o.scope, ...versionCheck },
          d.kind === "profile"
            ? {
                $set: {
                  aboutVersion: d.about ? d.profileVersion : null,
                  whatsappVersion: d.whatsapp ? d.profileVersion : null,
                  services: d.services,
                  servicesHi: (d.servicesHi ?? []).slice(0, d.services.length),
                  facilitiesHi: (d.facilitiesHi ?? []).slice(
                    0,
                    d.facilities.length,
                  ),
                  facilities: d.facilities,
                },
                $inc: { contentVersion: 1 },
              }
            : { $set: { updatedAt: new Date() } },
        )
        .select("_id");
      if (!website) throw stale();
      // First enabling record details also enables the owner's dedicated upload.
      // A later "hide photo" on an already public record must clear it.
      const keepWebsiteImage =
        image?.slot === "website" &&
        image.credentialApproval === "website" &&
        d.kind !== "profile" &&
        d.approved &&
        !include &&
        !(await this.db[d.kind].exists({
          ...o.scope,
          _id: owner,
          publicVersion: d.version,
        }));
      if (d.kind === "profile") {
        if (
          !(await this.db.pharmacies.exists({
            ...pharmacy(o),
            ...mediaVersion(d.mediaRevision),
            $expr: {
              $eq: [{ $ifNull: ["$profileVersion", 0] }, d.profileVersion],
            },
          }))
        )
          throw stale();
      } else {
        const record = await this.db[d.kind].updateOne(
          {
            ...o.scope,
            _id: d.id,
            archivedAt: null,
            version: d.version,
            ...(d.photo ? { publicVersion: d.version } : {}),
            ...mediaVersion(d.mediaRevision),
            ...(d.kind === "pharmacists" ? { status: "ACTIVE" } : {}),
          },
          {
            $set: {
              publicIntro:
                d.approved && d.kind === "pharmacists"
                  ? d.intro?.trim() || null
                  : null,
              publicVersion: d.approved ? d.version : null,
              publicHolderVersion:
                d.kind === "licences" && d.approved && d.holder
                  ? d.version
                  : null,
            },
          },
        );
        if (!record.matchedCount) throw stale();
      }
      if (
        image &&
        !keepWebsiteImage &&
        !(
          await this.db.assets.updateOne(
            {
              ...query,
              _id: image._id,
              ...(d.kind === "profile"
                ? {}
                : { credentialApproval: image.credentialApproval ?? null }),
            },
            {
              $set: {
                publicThumbnail: thumbnail ?? null,
                publicSmall,
                ...approvalUpdate,
              },
            },
          )
        ).matchedCount
      )
        throw stale();
      await audit(this.db, o, "WEBSITE_DISPLAY_UPDATED", d.kind, owner, [
        d.kind === "profile" ? "business" : d.approved ? "approved" : "hidden",
        include || keepWebsiteImage ? "image-approved" : "image-hidden",
      ]);
      return { saved: true };
    });
  }
}
