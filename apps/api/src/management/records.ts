import { credentialFilter } from "../publishing/configuration";
import { Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Types, type InferSchemaType } from "mongoose";
import { z } from "zod";
import { Store } from "../auth/store";
import type { licence } from "./schema";
import { files } from "../media/service";
import {
  audit,
  parse,
  pharmacy,
  InputError,
  stale,
  objectId,
  type Owner,
  type Scope,
} from "./scope";
import {
  schemas,
  validateRecord,
  normalized,
  indicators,
  indicator,
  windowDates,
  querySchema,
} from "./rules";
import type {
  Kind,
  Entry,
  PageResult,
  Summary,
  FileInfo,
} from "../../../../packages/types/management";
type Row = InferSchemaType<typeof licence> & { _id: Types.ObjectId };
const publicColumns =
  "number name state category authority qualification designation";
const listColumns =
  publicColumns +
  " issued validity due status version archivedAt createdAt updatedAt";
const detailColumns = listColumns + " notes start end phone email";
export function kind(value: string): Kind {
  if (value !== "licences" && value !== "pharmacists")
    throw new NotFoundException();
  return value;
}
const version = z.number().int().nonnegative();
const transition = z.strictObject({ version });
const update = z.strictObject({
  version,
  fields: z.record(z.string().regex(/^[a-zA-Z]+$/), z.string()),
});
const fields = (k: Kind, r: Row) =>
  Object.fromEntries(
    Object.keys(schemas[k].shape).flatMap((key) => {
      const v = r[key as keyof Row];
      return typeof v === "string" ? [[key, v]] : [];
    }),
  ) as Record<string, string>;
function entry(
  k: Kind,
  r: Row,
  w: ReturnType<typeof windowDates>,
  primary: string | undefined,
  assets: FileInfo[],
): Entry {
  return {
    id: String(r._id),
    version: r.version,
    fields: fields(k, r),
    indicator: indicator(r, w),
    primary: k === "pharmacists" && primary === String(r._id),
    archivedAt: r.archivedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    files: assets,
  };
}
const prefix = (k: Kind) => (k === "licences" ? "LICENCE" : "PHARMACIST");
@Injectable()
export class Records {
  constructor(
    private db: Store,
    private config: ConfigService,
  ) {}
  private dates(zone: string) {
    return windowDates(zone, this.config.getOrThrow<number>("REMINDER_DAYS"));
  }
  private async context(o: Owner) {
    const p = await this.db.pharmacies
      .findOne(pharmacy(o))
      .select("timezone primaryPharmacist")
      .lean();
    if (!p) throw new NotFoundException();
    return {
      w: this.dates(p.timezone ?? "Asia/Kolkata"),
      primary: p.primaryPharmacist?.toString(),
    };
  }
  async summary(s: Scope, zone: string, primary?: string): Promise<Summary> {
    const { today, until } = this.dates(zone);
    const scope = {
      tenantId: new Types.ObjectId(s.tenantId),
      pharmacyId: new Types.ObjectId(s.pharmacyId),
      archivedAt: null,
    };
    const count = (when: object) => ({ $sum: { $cond: [when, 1, 0] } });
    const soon = {
        $and: [{ $gte: ["$due", today] }, { $lte: ["$due", until] }],
      },
      passed = { $and: [{ $gt: ["$due", ""] }, { $lt: ["$due", today] }] },
      unknown = { $eq: ["$validity", "UNKNOWN"] };
    const [l, p, person] = await Promise.all([
      this.db.licences.aggregate<Summary["licences"]>([
        { $match: scope },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: count({ $eq: ["$status", "ACTIVE"] }),
            soon: count(soon),
            passed: count(passed),
            unknown: count(unknown),
          },
        },
        { $project: { _id: 0 } },
      ]),
      this.db.pharmacists.aggregate<Omit<Summary["pharmacists"], "primary">>([
        { $match: scope },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: count({ $eq: ["$status", "ACTIVE"] }),
            review: count({ $or: [soon, passed, unknown] }),
          },
        },
        { $project: { _id: 0 } },
      ]),
      primary
        ? this.db.pharmacists
            .findOne({ ...scope, _id: primary, status: "ACTIVE" })
            .select("name -_id")
            .lean()
        : null,
    ]);
    return {
      licences: l[0] ?? { total: 0, soon: 0, passed: 0, unknown: 0 },
      pharmacists: {
        ...(p[0] ?? { total: 0, active: 0, review: 0 }),
        primary: person?.name ?? null,
      },
    };
  }
  async list(o: Owner, k: Kind, input: unknown): Promise<PageResult> {
    const q = parse(querySchema, input),
      { w, primary } = await this.context(o);
    const filter: Record<string, unknown> = {
      ...o.scope,
      archivedAt: q.archived === "true" ? { $ne: null } : null,
    };
    if (q.status) filter.status = q.status;
    if (q.category) filter.category = q.category;
    if (q.dateStatus) Object.assign(filter, indicators(w)[q.dateStatus]);
    if (q.search) {
      const escaped = (s: string) =>
        new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { name: escaped(q.search) },
        { normalized: escaped(normalized(q.search)) },
        { authority: escaped(q.search) },
      ];
    }
    const model = this.db[k],
      { limit, page } = q;
    const [rows, total] = await Promise.all([
      model
        .find(filter)
        .select(listColumns)
        .sort({ [q.sortBy]: q.sortOrder === "asc" ? 1 : -1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      model.countDocuments(filter),
    ]);
    const media = rows.length
      ? await files(
          this.db,
          o.scope,
          k,
          rows.map((r) => String(r._id)),
          true,
        )
      : new Map<string, FileInfo[]>();
    return {
      items: rows.map((r) =>
        entry(k, r, w, primary, media.get(String(r._id)) ?? []),
      ),
      total,
      page,
      limit,
    };
  }
  async detail(o: Owner, k: Kind, id: string) {
    const r = await this.db[k]
      .findOne({ ...o.scope, _id: objectId(id) })
      .select(detailColumns)
      .lean();
    if (!r) throw new NotFoundException();
    const [{ w, primary }, media] = await Promise.all([
      this.context(o),
      files(this.db, o.scope, k, [id]),
    ]);
    return entry(k, r, w, primary, media.get(id) ?? []);
  }
  async write(o: Owner, k: Kind, input: unknown, id?: string) {
    const model = this.db[k];
    try {
      const key = await this.db.connection.transaction(async () => {
        if (!id) {
          const data = validateRecord(k, input);
          const row = await model.create({ ...o.scope, ...data });
          await audit(this.db, o, prefix(k) + "_ADDED", k, row.id);
          return String(row._id);
        }
        const patch = parse(update, input);
        const match = { ...o.scope, _id: objectId(id), archivedAt: null };
        const r = await model.findOne(match).select(detailColumns).lean();
        if (!r) throw new NotFoundException();
        if (r.version !== patch.version) throw stale();
        const data = validateRecord(k, { ...fields(k, r), ...patch.fields });
        if (
          !(
            await model.updateOne(
              { ...match, version: patch.version },
              { $set: data, $inc: { version: 1 } },
            )
          ).matchedCount
        )
          throw stale();
        if (k === "pharmacists" && data.status !== "ACTIVE")
          await this.clear(o, id);
        await audit(
          this.db,
          o,
          k === "pharmacists" && r.status !== data.status
            ? "PHARMACIST_STATUS"
            : prefix(k) + "_UPDATED",
          k,
          id,
          Object.keys(patch.fields),
        );
        return id;
      });
      return await this.detail(o, k, key);
    } catch (e) {
      if ((e as { code?: number })?.code === 11000)
        throw new InputError(
          "number",
          "This number already exists for this pharmacy. Check archived records too.",
          409,
        );
      throw e;
    }
  }
  private async clear(o: Owner, id: string) {
    if (
      (
        await this.db.pharmacies.updateOne(
          { ...pharmacy(o), primaryPharmacist: id },
          { $unset: { primaryPharmacist: 1 } },
        )
      ).modifiedCount
    )
      await audit(this.db, o, "PRIMARY_CLEARED", "pharmacists", id);
  }
  async act(o: Owner, k: Kind, id: string, action: string, input: unknown) {
    const { version } = parse(transition, input);
    const primary = action === "set-primary",
      restore = action === "restore";
    if (
      (primary && k !== "pharmacists") ||
      (!primary && !restore && action !== "archive")
    )
      throw new NotFoundException();
    await this.db.connection.transaction(async () => {
      const cond = {
        ...o.scope,
        _id: objectId(id),
        version,
        archivedAt: restore ? { $ne: null } : null,
        ...(primary ? { status: "ACTIVE" } : {}),
      };
      const record = await this.db[k].findOne(cond).lean();
      if (!record) throw stale();
      const staff = k === "pharmacists";
      const current = staff
        ? await this.db.pharmacies
            .findOne(pharmacy(o))
            .select("primaryPharmacist")
            .lean()
        : null;
      const eligibility = credentialFilter(staff);
      const eligible =
        restore &&
        !!(await this.db[k].exists({
          ...cond,
          status: "ACTIVE",
          $and: eligibility.$and,
        }));
      const approved = eligible && record.wasApproved;
      const history = restore
        ? {
            wasPrimary: false,
            wasApproved: false,
            wasHolderApproved: false,
            ...(approved
              ? {
                  publicVersion: version + 1,
                  ...(record.wasHolderApproved
                    ? { publicHolderVersion: version + 1 }
                    : {}),
                }
              : {}),
          }
        : {
            wasPrimary: staff && String(current?.primaryPharmacist) === id,
            wasApproved: record.publicVersion === version,
            wasHolderApproved: record.publicHolderVersion === version,
          };
      // Touch the selected row in the same transaction as the single pharmacy pointer.
      const result = await this.db[k].updateOne(cond, {
        $inc: { version: 1 },
        ...(!primary
          ? { $set: { ...history, archivedAt: restore ? null : new Date() } }
          : {}),
      });
      if (!result.matchedCount) throw stale();
      if (primary) {
        if (
          !(
            await this.db.pharmacies.updateOne(pharmacy(o), {
              primaryPharmacist: id,
            })
          ).matchedCount
        )
          throw stale();
      } else if (!restore && staff) await this.clear(o, id);
      else if (
        eligible &&
        staff &&
        record.wasPrimary &&
        !current?.primaryPharmacist
      ) {
        const changed = await this.db.pharmacies.updateOne(
          { ...pharmacy(o), primaryPharmacist: null },
          { $set: { primaryPharmacist: id } },
        );
        if (changed.modifiedCount)
          await audit(this.db, o, "PRIMARY_CHANGED", k, id);
      }
      await audit(
        this.db,
        o,
        primary
          ? "PRIMARY_CHANGED"
          : prefix(k) + (restore ? "_RESTORED" : "_ARCHIVED"),
        k,
        id,
      );
    });
    return this.detail(o, k, id);
  }
}
