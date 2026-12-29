import { Traffic } from "../activity/traffic";
import {
  checked,
  credentialFilter,
  resolveImages,
} from "../publishing/configuration";
import { Injectable, NotFoundException } from "@nestjs/common";
import { Store } from "../auth/store";
import { valid } from "../onboarding/identifiers";
import { addressKeys, weeklyHours } from "../management/profile";
import { parse, pharmacy, type Owner, type Scope } from "../management/scope";
import { paging } from "../inventory/rules";
import { directory, directoryQuery } from "./directory";
import type {
  PharmacySite,
  SitePage,
  WebRecord,
} from "../../../../packages/types/website";
import type { Kind } from "../../../../packages/types/management";
import { z } from "zod";
const published = () => ({
  status: "PUBLISHED" as const,
  currentVersionId: { $type: "objectId" as const },
  publishedAt: { $type: "date" as const, $lte: new Date() },
});
const thumbnail = (value?: string | null) =>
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
  ) {
    const { page, limit } = parse(paging, input);
    const staff = kind === "pharmacists";
    const filter = {
      ...scope,
      ...credentialFilter(staff),
      ...(onlyPrimary ? { _id: primary } : {}),
    };
    const model = this.db[kind];
    const [rows, total] = await Promise.all([
      model
        .find(filter)
        .select(
          "number authority issued validity due state " +
            (staff ? "name qualification designation" : "category status"),
        )
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      model.countDocuments(filter),
    ]);
    const images =
      staff && rows.length
        ? await this.db.assets
            .find({
              ...scope,
              kind,
              slot: "photo",
              phase: "ATTACHED",
              owner: { $in: rows.map((r) => r._id) },
              publicThumbnail: { $type: "string" },
            })
            .select("owner +publicThumbnail")
            .lean()
        : [];
    const photos = new Map<string, string | null | undefined>(
      images.map((i) => [String(i.owner), i.publicThumbnail] as const),
    );
    const items: WebRecord[] = rows.map((r) => ({
      number: r.number,
      authority: r.authority ?? undefined,
      state: r.state ?? undefined,
      issued: r.issued ?? undefined,
      validity: r.validity,
      due: r.due ?? undefined,
      ...(staff
        ? {
            name: r.name,
            qualification: r.qualification ?? undefined,
            designation: r.designation ?? undefined,
            primary: primary === String(r._id),
            photo: thumbnail(photos.get(String(r._id))),
          }
        : { category: r.category ?? undefined, status: r.status }),
    }));
    return { page, limit, total, items };
  }
  async render(
    target: string | Owner,
    page: SitePage,
    input: unknown,
    qr = false,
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
        "tenantId slug name pharmacyType businessEmail businessPhone address openingHours primaryPharmacist profileVersion description descriptionHi year hospital department unitLocation whatsapp",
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
        primary: hex(theme?.primaryColor, "#1E3A8A"),
        action: hex(theme?.secondaryColor, "#2563EB"),
        accent: hex(theme?.accentColor, "#60A5FA"),
        background: hex(theme?.backgroundColor, "#F8FAFC"),
        text: hex(theme?.textColor, "#0F172A"),
        radius: Math.max(0, Math.min(32, theme?.borderRadius ?? 16)),
      },
    };
    if (typeof target === "string") {
      const version = await this.db.versions
        .findOne({ ...scope, websiteId: site._id, _id: site.currentVersionId })
        .select("publishedConfiguration versionNumber")
        .lean();
      const d = checked(version?.publishedConfiguration);
      if (!version || !d) throw new NotFoundException();
      const images = await resolveImages(
        this.db,
        scope,
        String(site.themeId),
        d,
        true,
      );
      data.publication = {
        design: { ...d, logo: "", heroImage: "" },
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
    if (
      site.whatsappVersion === v &&
      p.whatsapp &&
      /^(?:\+91)?[1-9]\d{9}$/.test(p.whatsapp)
    )
      data.whatsapp = "91" + p.whatsapp.slice(-10);
    const primary = p.primaryPharmacist?.toString();
    if (page === "home") {
      parse(z.strictObject({}), input);
      const [featured, licences, person] = await Promise.all([
        directory(this.db, scope, parse(directoryQuery, {}), true),
        this.records(scope, "licences", primary, { limit: 2 }),
        primary
          ? this.records(scope, "pharmacists", primary, { limit: 1 }, true)
          : undefined,
      ]);
      data.medicines = featured.medicines;
      data.records = licences;
      data.primary = person?.items[0];
    } else if (page === "medicines")
      Object.assign(
        data,
        await directory(this.db, scope, parse(directoryQuery, input)),
      );
    else if (page === "licence" || page === "pharmacist")
      data.records = await this.records(
        scope,
        page === "licence" ? "licences" : "pharmacists",
        primary,
        input,
      );
    else parse(z.strictObject({}), input);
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
      data.viewTicket = await this.traffic.issue({
        ...scope,
        slug: p.slug,
        section: page,
        qr,
        version: String(site.currentVersionId),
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
