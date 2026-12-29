import { Injectable, NotFoundException } from "@nestjs/common";
import sharp from "sharp";
import { z } from "zod";
import { Store } from "../auth/store";
import { Cloud } from "../media/cloud";
import { text } from "../management/profile";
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
  photo: z.boolean(),
});
const choice = paging.extend({ kind: z.enum(["licences", "pharmacists"]) });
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
        .select("profileVersion mediaRevision whatsapp")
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
      whatsapp: w.whatsappVersion === v,
      hasWhatsapp: !!p.whatsapp,
      logo: !!logo?.publicThumbnail,
      hasLogo: !!logo,
      mediaRevision: p.mediaRevision ?? 0,
      services: w.services ?? [],
      servicesHi: w.servicesHi ?? [],
      facilitiesHi: w.facilitiesHi ?? [],
      facilities: w.facilities ?? [],
    };
  }
  async choices(o: Owner, input: unknown): Promise<StockPage<DisplayChoice>> {
    const { kind, page, limit } = parse(choice, input);
    const staff = kind === "pharmacists";
    const filter = {
      ...o.scope,
      archivedAt: null,
      ...(staff ? { status: "ACTIVE" } : {}),
    };
    const model = this.db[kind];
    const rows = await model
      .find(filter)
      .select("name number category version publicVersion mediaRevision")
      .sort({ name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    const assets = staff
      ? await this.db.assets
          .find({
            ...o.scope,
            kind,
            slot: "photo",
            owner: { $in: rows.map((r) => r._id) },
            phase: "ATTACHED",
          })
          .select("owner +publicThumbnail")
          .lean()
      : [];
    return {
      page,
      limit,
      total: await model.countDocuments(filter),
      items: rows.map((r) => {
        const image = assets.find((a) => a.owner.equals(r._id));
        const approved = r.publicVersion === r.version;
        return {
          id: String(r._id),
          label: (staff ? r.name : r.category) + " · " + r.number,
          version: r.version,
          mediaRevision: r.mediaRevision ?? 0,
          approved,
          hasPhoto: !!image,
          photo: approved && !!image?.publicThumbnail,
        };
      }),
    };
  }
  async save(o: Owner, body: unknown) {
    const d = parse(z.union([profile, entry]), body);
    const owner = d.kind === "profile" ? o.scope.pharmacyId : d.id;
    const include = d.kind === "profile" ? d.logo : d.photo;
    if (
      d.kind !== "profile" &&
      include &&
      (d.kind !== "pharmacists" || !d.approved)
    )
      throw new InputError("photo", "Approve the pharmacist first.");
    const query = {
      ...o.scope,
      owner,
      kind: d.kind,
      slot: d.kind === "profile" ? "logo" : "photo",
      phase: "ATTACHED" as const,
    };
    const image =
      d.kind === "licences"
        ? null
        : await this.db.assets
            .findOne(query)
            .select("key bytes +publicThumbnail")
            .lean();
    if (include && !image) throw stale();
    let thumbnail = include ? image?.publicThumbnail : null;
    if (include && image && !thumbnail) {
      const raw = await this.cloud.get(image.key, image.bytes);
      const webp = await sharp(raw, { limitInputPixels: 25000000 })
        .rotate()
        .resize(160, 160, {
          fit: d.kind === "profile" ? "inside" : "cover",
          withoutEnlargement: true,
        })
        .webp({ quality: 80 })
        .toBuffer();
      thumbnail = "data:image/webp;base64," + webp.toString("base64");
    }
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
            ...mediaVersion(d.mediaRevision),
            ...(d.kind === "pharmacists" ? { status: "ACTIVE" } : {}),
          },
          { $set: { publicVersion: d.approved ? d.version : null } },
        );
        if (!record.matchedCount) throw stale();
      }
      if (
        image &&
        !(
          await this.db.assets.updateOne(
            { ...query, _id: image._id },
            { $set: { publicThumbnail: thumbnail ?? null } },
          )
        ).matchedCount
      )
        throw stale();
      await audit(this.db, o, "WEBSITE_DISPLAY_UPDATED", d.kind, owner, [
        d.kind === "profile" ? "business" : d.approved ? "approved" : "hidden",
        include ? "image-approved" : "image-hidden",
      ]);
      return { saved: true };
    });
  }
}
