import { Traffic } from "../activity/traffic";
import {
  checked,
  credentialFilter,
  resolveImages,
} from "../publishing/configuration";
import { whatsappEnabled, whatsappNumber } from "../management/profile";
import { Injectable, NotFoundException } from "@nestjs/common";
import { Store } from "../auth/store";
import { valid } from "../onboarding/identifiers";
import { addressKeys, weeklyHours } from "../management/profile";
import { parse, pharmacy, type Owner, type Scope } from "../management/scope";
import { paging } from "../inventory/rules";
import { directory, directoryQuery, medicineCount } from "./directory";
import type {
  PharmacySite,
  SitePage,
  WebRecord,
} from "../../../../packages/types/website";
import type { Kind } from "../../../../packages/types/management";
import { z } from "zod";
export const published = () => ({
  status: "PUBLISHED" as const,
  currentVersionId: { $type: "objectId" as const },
  publishedAt: { $type: "date" as const, $lte: new Date() },
});
export const thumbnail = (value?: string | null) =>
  value && /^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/.test(value)
    ? value
    : undefined;
const hex = (value: string | undefined | null, fallback: string) =>
  value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
export const sections = z.enum([
  "home",
  "medicines",
  "licence",
  "pharmacist",
  "about",
  "contact",
]);

@Injectable()
export class WebsiteService {
  constructor(
    private db: Store,
    private traffic: Traffic,
  ) {}
  async sitemap(input: unknown) {
    const { page, limit } = parse(paging, input);
    const rows = await this.db.websites.aggregate<{ slug: string }>([
      { $match: published() },
      {
        $lookup: {
          from: "website_versions",
          localField: "currentVersionId",
          foreignField: "_id",
          let: { site: "$_id", tenant: "$tenantId", pharmacy: "$pharmacyId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$tenantId", "$tenant"] },
                    { $eq: ["$pharmacyId", "$pharmacy"] },
                    { $eq: ["$websiteId", "$site"] },
                  ],
                },
              },
            },
            { $project: { _id: 1 } },
          ],
          as: "activeVersion",
        },
      },
      { $match: { "activeVersion.0": { $exists: true } } },
      {
        $lookup: {
          from: "tenants",
          localField: "tenantId",
          foreignField: "_id",
          pipeline: [
            { $match: { status: "ACTIVE" } },
            { $project: { _id: 1 } },
          ],
          as: "tenant",
        },
      },
      { $match: { "tenant.0": { $exists: true } } },
      {
        $lookup: {
          from: "pharmacies",
          localField: "pharmacyId",
          foreignField: "_id",
          let: { tenant: "$tenantId" },
          pipeline: [
            {
              $match: {
                status: "ACTIVE",
                $expr: { $eq: ["$tenantId", "$$tenant"] },
              },
            },
            { $project: { slug: 1 } },
          ],
          as: "store",
        },
      },
      { $unwind: "$store" },
      { $sort: { "store.slug": 1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { _id: 0, slug: "$store.slug" } },
    ]);
    return {
      slugs: rows.map((r) => r.slug).filter(valid),
      more: rows.length === limit,
    };
  }
  private async records(
    scope: Scope,
    kind: Kind,
    primary: string | undefined,
    input: unknown,
    onlyPrimary = false,
    compact = false,
    approvals?: string[],
  ) {
    const { page, limit } = parse(paging, input);
    const staff = kind === "pharmacists";
    const filter = {
      ...scope,
      ...credentialFilter(staff),
      ...(onlyPrimary ? { _id: primary } : {}),
    };
    const model = this.db[kind];
    // Older public derivatives predate approval IDs. Reviewed private images
    // always receive a fresh ID and require inclusion in the chosen version.
    const snapshot =
      approvals === undefined
        ? {}
        : {
            $or: [
              { slot: "website", credentialApproval: "website" },
              { credentialApproval: { $exists: false } },
              { credentialApproval: { $in: approvals } },
            ],
          };
    // Prefer a photographed record without changing the public directory's sort.
    let preferred: string | undefined;
    if (compact && !onlyPrimary) {
      const owners = await this.db.assets.distinct("owner", {
        ...snapshot,
        ...scope,
        kind,
        phase: "ATTACHED",
        slot: { $in: ["website", staff ? "photo" : "certificate"] },
        publicThumbnail: { $type: "string" },
      });
      if (owners.length) {
        const row = await model
          .findOne({ ...filter, _id: { $in: owners } })
          .select("_id")
          .sort({ name: 1, _id: 1 })
          .lean();
        if (row) preferred = String(row._id);
      }
    }
    const [rows, total] = await Promise.all([
      model
        .find(filter)
        .select(
          "number authority issued validity due state " +
            (staff
              ? "name qualification designation publicIntro"
              : "category status name version publicHolderVersion"),
        )
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      model.countDocuments(filter),
    ]);
    if (preferred && !rows.some((r) => String(r._id) === preferred)) {
      const extra = await model
        .findOne({ ...filter, _id: preferred })
        .select(
          "number authority issued validity due state " +
            (staff
              ? "name qualification designation publicIntro"
              : "category status name version publicHolderVersion"),
        )
        .lean();
      if (extra) {
        rows.unshift(extra);
        rows.length = Math.min(rows.length, limit);
      }
    }
    const images = rows.length
      ? await this.db.assets
          .find({
            ...scope,
            kind,
            slot: { $in: ["website", staff ? "photo" : "certificate"] },
            phase: "ATTACHED",
            ...snapshot,
            owner: { $in: rows.map((r) => r._id) },
            publicThumbnail: { $type: "string" },
          })
          .select("owner +publicSmall +publicThumbnail")
          .lean()
      : [];
    const photos = new Map<string, string | null | undefined>(
      images.map(
        (i) =>
          [
            String(i.owner),
            compact && staff
              ? (thumbnail(i.publicSmall) ?? thumbnail(i.publicThumbnail))
              : (thumbnail(i.publicThumbnail) ?? thumbnail(i.publicSmall)),
          ] as const,
      ),
    );
    const small = new Map(
      images.map((i) => [String(i.owner), thumbnail(i.publicSmall)] as const),
    );
    const items: WebRecord[] = rows.map((r) => ({
      small: compact ? undefined : small.get(String(r._id)),
      number: r.number,
      authority: r.authority ?? undefined,
      state: r.state ?? undefined,
      issued: r.issued ?? undefined,
      validity: r.validity,
      due: r.due ?? undefined,
      ...(staff
        ? {
            name: r.name,
            intro: r.publicIntro ?? undefined,
            qualification: r.qualification ?? undefined,
            designation: r.designation ?? undefined,
            primary: primary === String(r._id),
            photo: thumbnail(photos.get(String(r._id))),
          }
        : {
            holder: r.publicHolderVersion === r.version ? r.name : undefined,
            photo: thumbnail(photos.get(String(r._id))),
            category: r.category ?? undefined,
            status: r.status,
          }),
    }));
    return { page, limit, total, items };
  }
  async render(
    target: string | Owner,
    page: SitePage,
    input: unknown,
    qr = false,
    mediaVersion?: string,
  ): Promise<PharmacySite> {
    if (typeof target === "string" && !valid(target))
      throw new NotFoundException();
    const alias =
      typeof target === "string"
        ? await this.db.aliases
            .findOne({ slug: target, retiredAt: { $type: "date" } })
            .select("tenantId pharmacyId")
            .lean()
        : null;
    const p = await this.db.pharmacies
      .findOne(
        typeof target === "string"
          ? {
              ...(alias
                ? { _id: alias.pharmacyId, tenantId: alias.tenantId }
                : { slug: target }),
              status: "ACTIVE",
            }
          : pharmacy(target),
      )
      .select(
        "tenantId slug name pharmacyType businessEmail businessPhone address openingHours primaryPharmacist profileVersion description descriptionHi year hospital department unitLocation whatsapp whatsappUseBusiness",
      )
      .lean();
    if (!p || !valid(p.slug)) throw new NotFoundException();
    const scope = { tenantId: String(p.tenantId), pharmacyId: String(p._id) };
    const [tenant, site] = await Promise.all([
      this.db.tenants.exists({ _id: p.tenantId, status: "ACTIVE" }),
      this.db.websites
        .findOne({
          ...scope,
          ...(typeof target === "string"
            ? published()
            : {
                status: {
                  $in: ["DRAFT", "PUBLISHED", "UNPUBLISHED", "SUSPENDED"],
                },
              }),
        })
        .select(
          "themeId currentVersionId publicationRevision status services facilities servicesHi facilitiesHi aboutVersion whatsappVersion",
        )
        .lean(),
    ]);
    if (!tenant || !site) throw new NotFoundException();
    const [theme, logo] = await Promise.all([
      typeof target === "string"
        ? null
        : this.db.themes
            .findOne({ ...scope, _id: site.themeId })
            .select(
              "primaryColor secondaryColor accentColor backgroundColor textColor borderRadius",
            )
            .lean(),
      this.db.assets
        .findOne({
          ...scope,
          owner: p._id,
          kind: "profile",
          slot: "logo",
          phase: "ATTACHED",
        })
        .select("_id +publicThumbnail")
        .lean(),
    ]);
    const v = p.profileVersion ?? 0;
    const address = p.address;
    const data: PharmacySite = {
      slug: p.slug,
      name: p.name,
      status: site.status as PharmacySite["status"],
      type: p.pharmacyType,
      phone: p.businessPhone,
      email: p.businessEmail,
      address: address
        ? addressKeys
            .map((key) => address[key as keyof typeof address])
            .filter(Boolean)
            .join(", ")
        : "",
      hours: weeklyHours(p.openingHours),
      services: site.services ?? [],
      servicesHi: site.servicesHi ?? [],
      facilitiesHi: site.facilitiesHi ?? [],
      facilities: site.facilities ?? [],
      logo: thumbnail(logo?.publicThumbnail),
      theme: {
        primary: hex(theme?.primaryColor, "#713B85"),
        action: hex(theme?.secondaryColor, "#713B85"),
        accent: hex(theme?.accentColor, "#D8B4FE"),
        background: hex(theme?.backgroundColor, "#F8F5FC"),
        text: hex(theme?.textColor, "#24172E"),
        radius: Math.max(0, Math.min(32, theme?.borderRadius ?? 16)),
      },
    };
    let approvals: string[] | undefined;
    if (typeof target !== "string" && mediaVersion) {
      const version = await this.db.versions
        .findOne({
          ...scope,
          websiteId: site._id,
          _id: parse(z.string().regex(/^[0-9a-f]{24}$/), mediaVersion),
        })
        .select("credentialApprovals")
        .lean();
      if (!version) throw new NotFoundException();
      approvals = version.credentialApprovals ?? [];
    }
    if (typeof target === "string") {
      const version = await this.db.versions
        .findOne({ ...scope, websiteId: site._id, _id: site.currentVersionId })
        .select(
          "publishedConfiguration versionNumber draftRevision credentialApprovals",
        )
        .lean();
      const d = checked(
        version?.publishedConfiguration,
        version?.draftRevision,
      );
      if (!version || !d) throw new NotFoundException();
      approvals = version.credentialApprovals ?? [];
      const images = await resolveImages(
        this.db,
        scope,
        String(site.themeId),
        d,
        true,
      );
      data.publication = {
        design: {
          ...d,
          logo: "",
          heroImage: "",
          gallery1: "",
          gallery2: "",
          gallery3: "",
          gallery4: "",
          stories: d.stories?.filter((x) => x.enabled),
        },
        images,
        revision: version.versionNumber,
      };
      data.theme = {
        ...data.theme,
        primary: d.primary,
        action: d.secondary,
        accent: d.accent,
        background: d.background,
        radius: d.radius,
      };
    }
    if (site.aboutVersion === v) {
      data.description = p.description ?? undefined;
      data.descriptionHi = p.descriptionHi ?? undefined;
      data.year = p.year ?? undefined;
      if (p.pharmacyType === "HOSPITAL") {
        data.hospital = p.hospital ?? undefined;
        data.department = p.department ?? undefined;
        data.unitLocation = p.unitLocation ?? undefined;
      }
    }
    if (whatsappEnabled(p, site.whatsappVersion))
      data.whatsapp = whatsappNumber(p) || undefined;
    const primary = p.primaryPharmacist?.toString();
    if (page === "about") {
      const { group, page: position } = parse(
        z.strictObject({
          group: z.enum(["licence", "pharmacist"]).optional(),
          page: paging.shape.page,
        }),
        input,
      );
      [data.records, data.professionals, data.medicineCount] =
        await Promise.all([
          this.records(
            scope,
            "licences",
            primary,
            { page: group === "licence" ? position : 1, limit: 4 },
            false,
            false,
            approvals,
          ),
          this.records(
            scope,
            "pharmacists",
            primary,
            { page: group === "pharmacist" ? position : 1, limit: 8 },
            false,
            false,
            approvals,
          ),
          medicineCount(this.db, scope),
        ]);
    } else if (page === "home") {
      parse(z.strictObject({}), input);
      const [featured, licences, person] = await Promise.all([
        directory(this.db, scope, parse(directoryQuery, {}), true),
        this.records(
          scope,
          "licences",
          primary,
          { limit: 1 },
          false,
          true,
          approvals,
        ),
        primary
          ? this.records(
              scope,
              "pharmacists",
              primary,
              { limit: 1 },
              true,
              true,
              approvals,
            )
          : undefined,
      ]);
      data.medicines = featured.medicines;
      data.medicineImage = thumbnail(featured.medicineImage);
      data.records = licences;
      data.primary = person?.items[0];
      if (!data.primary?.photo) {
        const team = await this.records(
          scope,
          "pharmacists",
          primary,
          {
            limit: 8,
          },
          false,
          true,
          approvals,
        );
        data.featuredPerson =
          team.items.find((r) => r.photo) ?? data.primary ?? team.items[0];
      }
    } else if (page === "medicines")
      Object.assign(
        data,
        await directory(this.db, scope, parse(directoryQuery, input)),
      );
    else if (page === "licence" || page === "pharmacist") {
      data.records = await this.records(
        scope,
        page === "licence" ? "licences" : "pharmacists",
        primary,
        input,
        false,
        false,
        approvals,
      );
      if (page === "pharmacist" && primary) {
        data.primary = (
          await this.records(
            scope,
            "pharmacists",
            primary,
            { limit: 1 },
            true,
            true,
            approvals,
          )
        ).items[0];
      }
      if (!data.primary?.photo) {
        const hero = await this.records(
          scope,
          page === "licence" ? "licences" : "pharmacists",
          primary,
          { limit: 1 },
          false,
          true,
          approvals,
        );
        if (page === "pharmacist") data.featuredPerson = hero.items[0];
        else data.licenceImage = hero.items[0]?.photo;
      }
    } else parse(z.strictObject({}), input);
    // Studio drafts can include private staged photos. Only the live publication
    // may supply the pharmacy photo fallback for the medicine directory.
    if (
      typeof target !== "string" &&
      (page === "home" || page === "medicines") &&
      !data.medicineImage &&
      !data.medicines?.items.some((item) => item.photo) &&
      site.status === "PUBLISHED" &&
      site.currentVersionId
    ) {
      const live = await this.db.versions
        .findOne({ ...scope, websiteId: site._id, _id: site.currentVersionId })
        .select("publishedConfiguration")
        .lean();
      const design = checked(live?.publishedConfiguration);
      if (design) {
        const images = await resolveImages(
          this.db,
          scope,
          String(site.themeId),
          design,
          true,
        );
        data.medicineImage =
          images[design.primaryPhoto ?? "heroImage"] ||
          images.heroImage ||
          images.gallery1;
      }
    }
    if (
      typeof target === "string" &&
      (!(await this.db.websites.exists({
        ...scope,
        ...published(),
        currentVersionId: site.currentVersionId,
        publicationRevision: site.publicationRevision,
      })) ||
        !(await this.db.pharmacies.exists({
          _id: p._id,
          tenantId: p.tenantId,
          slug: p.slug,
          status: "ACTIVE",
        })) ||
        !(await this.db.tenants.exists({ _id: p.tenantId, status: "ACTIVE" })))
    )
      throw new NotFoundException();
    if (
      typeof target === "string" &&
      target === p.slug &&
      site.currentVersionId
    ) {
      const search = page === "medicines" ? parse(directoryQuery, input) : null;
      data.audienceTicket = await this.traffic.issueAudience({
        ...scope,
        slug: p.slug,
        version: String(site.currentVersionId),
      });
      data.viewTicket = await this.traffic.issue({
        ...scope,
        slug: p.slug,
        section: page,
        qr,
        version: String(site.currentVersionId),
        items: data.medicines?.items.map((m) => m.name),
        matched:
          search?.q.trim() && search.page === 1
            ? data.medicines?.items.find(
                (m) => m.name.toLowerCase() === search.q.trim().toLowerCase(),
              )?.name
            : undefined,
        search: !!search?.q.trim() && search.page === 1,
      });
    }
    return data;
  }
}
