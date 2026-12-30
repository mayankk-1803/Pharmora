import { Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import { Store } from "../auth/store";
import { days } from "../onboarding/dto";
import { files } from "../media/service";
import { audit, parse, pharmacy, InputError, stale, type Owner } from "./scope";
import type {
  Business,
  Completion,
  Hours,
} from "../../../../packages/types/management";

export const text = (max = 120) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[^<>\x00-\x08\x0b\x0c\x0e-\x1f]*$/u, "Use plain text.");
export const phone = z
  .string()
  .trim()
  .max(24)
  .transform((v) => v.replace(/[ ()-]/g, ""))
  .pipe(
    z
      .string()
      .regex(/^(?:\+91)?[1-9]\d{9}$/, "Enter a 10-digit Indian phone number."),
  );
export const email = z.string().trim().max(254).toLowerCase().pipe(z.email());
const optionalPhone = z.union([z.literal(""), phone]);
const required = text(80).min(1);
export const addressKeys = [
  "addressLine1",
  "addressLine2",
  "locality",
  "landmark",
  "city",
  "district",
  "state",
  "pinCode",
  "country",
];
const hospital = ["hospital", "department", "hospitalPhone", "unitLocation"];
const profileFields = z.strictObject({
  name: text(100).min(2).regex(/\p{L}/u, "Include a letter."),
  registeredName: text(150),
  description: text(500),
  descriptionHi: text(500),
  year: z
    .string()
    .refine(
      (v) =>
        !v ||
        (/^\d{4}$/.test(v) &&
          Number(v) >= 1000 &&
          Number(v) <= new Date().getFullYear()),
      "Enter an establishment year up to this year.",
    ),
  businessPhone: phone,
  businessEmail: email,
  alternatePhone: optionalPhone,
  whatsapp: optionalPhone,
  website: z.union([
    z.literal(""),
    z
      .url({ protocol: /^https?$/ })
      .max(512)
      .refine(
        (v) => URL.canParse(v) && !new URL(v).username && !new URL(v).password,
        "Remove credentials.",
      ),
  ]),
  addressLine1: text(160).min(1),
  addressLine2: text(160),
  landmark: text(),
  locality: required,
  city: required,
  district: required,
  state: required,
  pinCode: z.string().regex(/^[1-9]\d{5}$/, "Enter a six-digit Indian PIN."),
  country: z.literal("India"),
  hospital: text(),
  department: text(),
  unitLocation: text(),
  hospitalPhone: optionalPhone,
});
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm.");
const weekly = z
  .array(
    z.strictObject({
      day: z.string(),
      mode: z.enum(["OPEN", "CLOSED", "ALL_DAY"]),
      intervals: z
        .array(z.strictObject({ opens: clock, closes: clock }))
        .max(6),
    }),
  )
  .length(7);
// Missing means unconfigured. Null is an explicit opt-out, and stale
// approvals must never expose a previously saved private number.
export function whatsappEnabled(
  p: {
    profileVersion?: number | null;
    whatsapp?: string | null;
    whatsappUseBusiness?: boolean | null;
  },
  approval?: number | null,
) {
  return (
    approval === (p.profileVersion ?? 0) ||
    (approval === undefined && !p.whatsapp && p.whatsappUseBusiness !== false)
  );
}
export function whatsappNumber(p: {
  whatsappUseBusiness?: boolean | null;
  businessPhone?: string | null;
  whatsapp?: string | null;
}) {
  const n =
    ((p.whatsappUseBusiness ?? !p.whatsapp)
      ? p.businessPhone
      : p.whatsapp
    )?.replace(/[ ()-]/g, "") ?? "";
  return /^(?:\+?91)?[1-9]\d{9}$/.test(n) ? "91" + n.slice(-10) : "";
}
const patch = z.strictObject({
  whatsappContact: z
    .strictObject({
      enabled: z.boolean(),
      useBusiness: z.boolean(),
      version: z.number().int().nonnegative(),
    })
    .optional(),
  version: z.number().int().nonnegative(),
  fields: profileFields.partial().optional(),
  openingHours: weekly.optional(),
});
function minutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}
export function validateHours(value: unknown) {
  const hours = parse(weekly, value);
  const ranges: { a: number; b: number }[] = [];
  hours.forEach(({ day, mode, intervals }, i) => {
    const fail = () => {
      throw new InputError(
        "openingHours." + i,
        "Review " + days[i] + " for missing, overlapping or conflicting hours.",
      );
    };
    if (day !== days[i] || (mode === "OPEN") !== Boolean(intervals.length))
      fail();
    for (const { opens, closes } of mode === "ALL_DAY"
      ? [{ opens: "00:00", closes: "24:00" }]
      : intervals) {
      const start = minutes(opens),
        end = minutes(closes);
      if (start === end) fail();
      const a = i * 1440 + start,
        b = i * 1440 + end + (end < start ? 1440 : 0);
      if (
        ranges.some((r) =>
          [-10080, 0, 10080].some(
            (offset) => r.a < b + offset && a + offset < r.b,
          ),
        )
      )
        fail();
      ranges.push({ a, b });
    }
  });
  return hours;
}
type Source = {
  name?: string;
  pharmacyType?: string;
  businessPhone?: string;
  businessEmail?: string;
  address?: Partial<Record<string, string | null>> | null;
};
export function completion(p: Source): Completion {
  const info = {
    name: p.name,
    pharmacyType: p.pharmacyType,
    businessPhone: p.businessPhone,
    businessEmail: p.businessEmail,
    ...Object.fromEntries(
      addressKeys
        .filter((k) => !["landmark", "addressLine2"].includes(k))
        .map((k) => [k, p.address?.[k]]),
    ),
  };
  const missing = Object.entries(info)
    .filter(([, v]) => !v?.trim())
    .map(([k]) => k);
  const total = Object.keys(info).length,
    completed = total - missing.length;
  return {
    completed,
    total,
    missing,
    percentage: Math.round((completed * 100) / total),
    complete: !missing.length,
  };
}
export const publicBusinessFields =
  "name description descriptionHi businessPhone businessEmail address openingHours timezone";
export function weeklyHours(
  rows?:
    | {
        day: string;
        mode: Hours["mode"];
        opens?: string | null;
        closes?: string | null;
        intervals?: { opens?: string | null; closes?: string | null }[] | null;
      }[]
    | null,
): Hours[] {
  return days.map((day) => {
    const h = rows?.find((h) => h.day === day);
    return {
      day,
      mode: h?.mode ?? "CLOSED",
      intervals:
        h?.mode === "OPEN"
          ? (h.intervals?.map((v) => ({
              opens: v.opens ?? "",
              closes: v.closes ?? "",
            })) ?? [{ opens: h.opens ?? "", closes: h.closes ?? "" }])
          : [],
    };
  });
}
@Injectable()
export class Profiles {
  constructor(private db: Store) {}
  async read(o: Owner): Promise<Business> {
    const p = await this.db.pharmacies
      .findOne(pharmacy(o))
      .select(
        publicBusinessFields +
          " pharmacyType registeredName year alternatePhone whatsapp whatsappUseBusiness website hospital department unitLocation hospitalPhone status createdAt profileVersion",
      )
      .lean();
    if (!p) throw new NotFoundException();
    const web = await this.db.websites
      .findOne(o.scope)
      .select("whatsappVersion contentVersion")
      .lean();
    const flat = { ...p, ...p.address };
    const fields: Record<string, string> = {};
    for (const k of Object.keys(profileFields.shape)) {
      if (p.pharmacyType !== "HOSPITAL" && hospital.includes(k)) continue;
      const v = flat[k as keyof typeof flat];
      fields[k] = typeof v === "string" ? v : "";
    }
    const openingHours = weeklyHours(p.openingHours);
    return {
      fields,
      whatsappContact: web
        ? {
            version: web.contentVersion ?? 0,
            enabled:
              whatsappEnabled(p, web.whatsappVersion) && !!whatsappNumber(p),
            useBusiness: p.whatsappUseBusiness ?? !p.whatsapp,
          }
        : undefined,
      openingHours,
      timezone: p.timezone ?? "Asia/Kolkata",
      version: p.profileVersion ?? 0,
      createdAt: p.createdAt.toISOString(),
      status: p.status,
      pharmacyType: p.pharmacyType,
      completion: completion(p),
      files:
        (await files(this.db, o.scope, "profile", [o.scope.pharmacyId])).get(
          o.scope.pharmacyId,
        ) ?? [],
    };
  }
  async update(o: Owner, value: unknown) {
    const {
      version,
      fields = {},
      openingHours,
      whatsappContact,
    } = parse(patch, value);
    const keys = Object.keys(fields);
    if (!keys.length && !openingHours && !whatsappContact)
      throw new InputError("fields", "Select a field to update.");
    const set: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields))
      set[addressKeys.includes(k) ? "address." + k : k] = v;
    if (openingHours) set.openingHours = validateHours(openingHours);
    await this.db.connection.transaction(async () => {
      const existing = await this.db.pharmacies
        .findOne(pharmacy(o))
        .select("pharmacyType businessPhone whatsapp whatsappUseBusiness");
      if (!existing) throw new NotFoundException();
      if (
        existing.pharmacyType !== "HOSPITAL" &&
        keys.some((k) => hospital.includes(k))
      )
        throw new InputError("hospital", "Hospital details are unavailable.");
      const web = await this.db.websites
        .findOne(o.scope)
        .select("whatsappVersion contentVersion aboutVersion")
        .lean();
      if (
        whatsappContact &&
        (!web || (web.contentVersion ?? 0) !== whatsappContact.version)
      )
        throw stale();
      if (whatsappContact) {
        set.whatsappUseBusiness = whatsappContact.useBusiness;
        keys.push("whatsappUseBusiness");
      }
      const number = whatsappNumber({
        businessPhone: fields.businessPhone ?? existing.businessPhone,
        whatsapp: fields.whatsapp ?? existing.whatsapp,
        whatsappUseBusiness:
          whatsappContact?.useBusiness ?? existing.whatsappUseBusiness,
      });
      if (whatsappContact?.enabled && !number)
        throw new InputError(
          "whatsapp",
          "Enter a valid Indian WhatsApp number.",
        );
      const match =
        version === 0
          ? {
              $or: [
                { profileVersion: 0 },
                { profileVersion: { $exists: false } },
              ],
            }
          : { profileVersion: version };
      if (
        !(
          await this.db.pharmacies.updateOne(
            { ...pharmacy(o), ...match },
            { $set: set, $inc: { profileVersion: 1 } },
            { runValidators: true },
          )
        ).matchedCount
      )
        throw stale();
      if (web && (whatsappContact || web.whatsappVersion === version)) {
        // An unrelated profile edit can carry consent forward only for the same destination.
        const allowed = whatsappContact
          ? whatsappContact.enabled
          : !!number && number === whatsappNumber(existing);
        const onlyChat =
          !openingHours &&
          keys.every((k) => k === "whatsapp" || k === "whatsappUseBusiness");
        const saved = await this.db.websites.updateOne(
          {
            ...o.scope,
            _id: web._id,
            $expr: {
              $eq: [
                { $ifNull: ["$contentVersion", 0] },
                web.contentVersion ?? 0,
              ],
            },
          },
          {
            $set: {
              whatsappVersion: allowed ? version + 1 : null,
              ...(onlyChat && web.aboutVersion === version
                ? { aboutVersion: version + 1 }
                : {}),
            },
            $inc: { contentVersion: 1 },
          },
        );
        if (!saved.matchedCount) throw stale();
        if (whatsappContact)
          await audit(
            this.db,
            o,
            "WEBSITE_DISPLAY_UPDATED",
            "profile",
            o.scope.pharmacyId,
            [allowed ? "whatsapp-approved" : "whatsapp-hidden"],
          );
      }
      const groups = new Map<string, string[]>();
      for (const k of keys) {
        const group = addressKeys.includes(k)
          ? "ADDRESS_UPDATED"
          : [
                "businessEmail",
                "businessPhone",
                "whatsapp",
                "whatsappUseBusiness",
                "website",
                "alternatePhone",
              ].includes(k)
            ? "CONTACT_UPDATED"
            : "PROFILE_UPDATED";
        groups.set(group, [...(groups.get(group) ?? []), k]);
      }
      if (openingHours) groups.set("HOURS_UPDATED", ["openingHours"]);
      for (const [event, changed] of groups)
        await audit(this.db, o, event, "profile", o.scope.pharmacyId, changed);
    });
    return this.read(o);
  }
}
