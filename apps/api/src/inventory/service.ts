import { AsyncLocalStorage } from "node:async_hooks";
import { Injectable, NotFoundException } from "@nestjs/common";
import { Store } from "../auth/store";
import {
  audit,
  InputError,
  objectId,
  parse,
  stale,
  type Owner,
  type Scope,
} from "../management/scope";
import { windowDates } from "../management/rules";
import {
  apply,
  confirmation,
  attach,
  batch,
  convert,
  expiryEnd,
  hash,
  history,
  identify,
  medicine,
  movement,
  normalize,
  paging,
  revision,
  settings,
} from "./rules";
import { batchFields, browse, metrics, movementFields } from "./queries";
import type { z } from "zod";
function withoutVersion<T extends object>(data: T) {
  const result = { ...data } as T & { version?: number };
  delete result.version;
  return result;
}
const dates = (days = 30) => windowDates("Asia/Kolkata", days);
function key(o: Owner, id: string) {
  return { ...o.scope, _id: objectId(id) };
}
function present<T>(row: T | null): T {
  if (!row) throw new NotFoundException();
  return row;
}
function dto<T extends { _id: unknown }>({ _id, ...fields }: T) {
  return { ...fields, id: String(_id) };
}
const duplicate = (e: unknown) =>
  e instanceof Error && "code" in e && e.code === 11000;
// Join an import row transaction so ledger writes and its checkpoint commit together.
const inventoryScope = new AsyncLocalStorage<Store>();
export function inventoryTransaction<T>(
  db: Store,
  fn: () => Promise<T>,
): Promise<T> {
  if (inventoryScope.getStore() === db) return fn();
  return db.connection.transaction(() => inventoryScope.run(db, fn));
}
async function unique<T>(
  db: Store,
  field: string,
  fn: () => Promise<T>,
  conflict?: () => Promise<string | undefined>,
) {
  try {
    return await inventoryTransaction(db, fn);
  } catch (e) {
    if (duplicate(e))
      throw new InputError(
        field,
        "Already registered. Check archived records too.",
        409,
        field === "name"
          ? "DUPLICATE_MEDICINE"
          : field === "medicineId"
            ? "DUPLICATE_INVENTORY"
            : "DUPLICATE_BATCH",
        inventoryScope.getStore() === db ? undefined : await conflict?.(),
      );
    throw e;
  }
}
@Injectable()
export class CatalogueService {
  constructor(private db: Store) {}
  list(o: Owner, q: unknown) {
    return browse(this.db, o.scope, true, q);
  }
  async read(o: Owner, id: string) {
    return (await browse(this.db, o.scope, true, {}, id)).items[0];
  }
  save(o: Owner, input: unknown, id?: string) {
    const d = id
      ? parse(medicine.extend(revision.shape), input)
      : { ...parse(medicine, input), version: 0 };
    const values = identify(withoutVersion(d));
    return unique(
      this.db,
      "name",
      async () => {
        let target = id;
        if (id) {
          const where = { ...key(o, id), archivedAt: null };
          const old = present(await this.db.medicines.findOne(where).lean());
          if (old.linked && old.identity !== values.identity)
            throw new InputError(
              "name",
              "Linked product identity and pack are fixed. Create a separate medicine.",
              409,
            );
          if (
            !(
              await this.db.medicines.updateOne(
                { ...where, version: d.version },
                { $set: values, $inc: { version: 1 } },
              )
            ).matchedCount
          )
            throw stale();
        } else
          target = (await this.db.medicines.create({ ...o.scope, ...values }))
            .id;
        const resource = String(target);
        await audit(
          this.db,
          o,
          id ? "MEDICINE_UPDATED" : "MEDICINE_CREATED",
          "medicine",
          resource,
        );
        return { id: resource };
      },
      async () =>
        (
          await this.db.medicines
            .findOne({ ...o.scope, identity: values.identity })
            .select("_id")
        )?.id,
    );
  }
  state(o: Owner, id: string, restore: boolean, b: unknown) {
    const { version } = parse(revision, b);
    return this.db.connection.transaction(async () => {
      if (!restore) {
        const linked = await this.db.inventory.exists({
          ...o.scope,
          medicineId: objectId(id),
          archivedAt: null,
        });
        if (linked)
          throw new InputError(
            "medicineId",
            "Archive its inventory first.",
            409,
            "LINKED_INVENTORY",
            String(linked._id),
          );
      }
      const result = await this.db.medicines.updateOne(
        { ...key(o, id), version, archivedAt: restore ? { $ne: null } : null },
        {
          $set: { archivedAt: restore ? null : new Date() },
          $inc: { version: 1 },
        },
      );
      if (!result.matchedCount) throw stale();
      await audit(
        this.db,
        o,
        restore ? "MEDICINE_RESTORED" : "MEDICINE_ARCHIVED",
        "medicine",
        id,
      );
      return { id };
    });
  }
}
@Injectable()
export class InventoryService {
  constructor(private db: Store) {}
  summary(scope: Scope) {
    return metrics(this.db, scope);
  }
  list(o: Owner, q: unknown) {
    return browse(this.db, o.scope, false, q);
  }
  async read(o: Owner, id: string) {
    return (await browse(this.db, o.scope, false, {}, id)).items[0];
  }
  // Pin private visibility while an approved catalogue import edits a linked product.
  async reservePrivate(o: Owner, id: string, version: number) {
    const result = await this.db.inventory.updateOne(
      { ...key(o, id), version, archivedAt: null, visible: { $ne: true } },
      { $inc: { version: 1 } },
    );
    if (!result.matchedCount) throw stale();
  }
  private async link(o: Owner, medicineId: string) {
    if (
      !(
        await this.db.medicines.updateOne(
          { ...key(o, medicineId), archivedAt: null },
          { $set: { linked: true }, $inc: { version: 1 } },
        )
      ).matchedCount
    )
      throw new NotFoundException();
  }
  private async requireDisplayOwner(o: Owner) {
    if (
      !(await this.db.memberships.exists({
        tenantId: o.scope.tenantId,
        userId: o.userId,
        status: "ACTIVE",
        role: "PHARMACY_OWNER",
      }))
    )
      throw new InputError(
        "visible",
        "Only the owner can change public visibility.",
        403,
      );
  }
  async confirm(o: Owner, b: unknown) {
    const { rows } = parse(confirmation, b);
    if (new Set(rows.map((r) => r.id)).size !== rows.length) throw stale();
    return this.db.connection.transaction(async () => {
      const confirmedAt = new Date();
      for (const row of rows) {
        const result = await this.db.inventory.updateOne(
          {
            ...key(o, row.id),
            archivedAt: null,
            version: row.version,
            availabilityOnly: true,
            tracked: false,
            onHand: 0,
            damaged: 0,
            quarantined: 0,
          },
          {
            $set: { confirmedAt, listedAvailable: row.available },
            $inc: { version: 1 },
          },
        );
        if (!result.matchedCount) throw stale();
        await audit(
          this.db,
          o,
          row.available ? "LISTING_AVAILABLE" : "LISTING_UNAVAILABLE",
          "inventory",
          row.id,
          ["listedAvailable", "confirmedAt"],
        );
      }
      return { confirmedAt, count: rows.length };
    });
  }
  add(o: Owner, b: unknown) {
    const data = parse(attach, b);
    if (data.availabilityOnly && data.tracked)
      throw new InputError("tracked", "Choose one tracking mode.");
    return unique(
      this.db,
      "medicineId",
      async () => {
        if (data.visible) await this.requireDisplayOwner(o);
        await this.link(o, data.medicineId);
        const item = await this.db.inventory.create({ ...o.scope, ...data });
        await audit(this.db, o, "INVENTORY_CREATED", "inventory", item.id);
        return { id: String(item.id) };
      },
      async () =>
        (
          await this.db.inventory
            .findOne({ ...o.scope, medicineId: data.medicineId })
            .select("_id")
        )?.id,
    );
  }
  edit(o: Owner, id: string, b: unknown, state?: "archive" | "restore") {
    const { version, ...d } = state
      ? parse(revision, b)
      : parse(settings.extend(revision.shape), b);
    return this.db.connection.transaction(async () => {
      const where = {
        ...key(o, id),
        archivedAt: state === "restore" ? { $ne: null } : null,
      };
      const r = present(await this.db.inventory.findOne(where).lean());
      if ("visible" in d && d.visible !== !!r.visible)
        await this.requireDisplayOwner(o);
      if (
        state &&
        (r.onHand ||
          r.damaged ||
          r.quarantined ||
          (await this.db.batches.exists({
            ...o.scope,
            inventoryId: id,
            $or: [
              { onHand: { $gt: 0 } },
              { damaged: { $gt: 0 } },
              { quarantined: { $gt: 0 } },
            ],
          })))
      )
        throw new InputError(
          "onHand",
          "Resolve all physical stock, including damaged and quarantined batches, first.",
          409,
          "PHYSICAL_STOCK",
          id,
        );
      if (state === "restore") await this.link(o, String(r.medicineId));
      const update = state
        ? {
            archivedAt: state === "restore" ? null : new Date(),
            previouslyVisible: state === "archive" && !!r.visible,
            visible:
              state === "restore" &&
              !!r.previouslyVisible &&
              !!(await this.db.memberships.exists({
                tenantId: o.scope.tenantId,
                userId: o.userId,
                status: "ACTIVE",
                role: "PHARMACY_OWNER",
              })),
          }
        : d;
      if (
        !(
          await this.db.inventory.updateOne(
            { ...where, version },
            { $set: update, $inc: { version: 1 } },
          )
        ).matchedCount
      )
        throw stale();
      if ("visible" in update && update.visible !== r.visible)
        await audit(this.db, o, "VISIBILITY_UPDATED", "inventory", id, [
          "visible",
        ]);
      await audit(
        this.db,
        o,
        state === "restore"
          ? "INVENTORY_RESTORED"
          : state
            ? "INVENTORY_ARCHIVED"
            : "INVENTORY_UPDATED",
        "inventory",
        id,
        Object.keys(update),
      );
      return { id };
    });
  }
  async batches(o: Owner, id: string, q: unknown) {
    const { page, limit } = parse(paging, q);
    const item = present(await this.db.inventory.findOne(key(o, id)).lean());
    const { today, until } = dates(item.warningDays ?? 30);
    const filter = { ...o.scope, inventoryId: id };
    const rows = await this.db.batches
      .find(filter)
      .select(batchFields)
      .sort({ end: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    return {
      items: rows.map(({ end, ...row }) => ({
        ...dto(row),
        available: end < today ? 0 : row.onHand - row.damaged - row.quarantined,
        status: !row.onHand
          ? "EMPTY"
          : end < today
            ? "EXPIRED"
            : end <= until
              ? "SOON"
              : "ACTIVE",
      })),
      page,
      limit,
      total: await this.db.batches.countDocuments(filter),
    };
  }
  saveBatch(o: Owner, id: string, b: unknown, batchId?: string) {
    const data = batchId
      ? parse(batch.extend(revision.shape), b)
      : { ...parse(batch, b), version: 0 };
    const end = expiryEnd(data.expiry);
    if (
      data.received > dates().today ||
      data.manufactured > data.received ||
      data.manufactured > end
    )
      throw new InputError(
        "received",
        "Check manufacturing, receipt and expiry dates.",
      );
    const fields = {
      ...withoutVersion(data),
      end,
      normalized: normalize(data.number),
    };
    return unique(this.db, "number", async () => {
      const item = await this.db.inventory.updateOne(
        { ...key(o, id), tracked: true, archivedAt: null },
        { $inc: { version: 1 } },
      );
      if (!item.matchedCount)
        throw new InputError(
          "inventoryId",
          "Active tracked inventory required.",
          409,
        );
      const parent = { ...o.scope, inventoryId: id };
      let target = batchId;
      if (batchId) {
        const where = { ...key(o, batchId), inventoryId: id };
        const old = present(await this.db.batches.findOne(where).lean());
        if (
          (old.number !== data.number || old.expiry !== data.expiry) &&
          (await this.db.movements.exists({ ...parent, batchId }))
        )
          throw new InputError(
            "expiry",
            "Batch identity and expiry are locked after a movement.",
            409,
          );
        if (
          !(
            await this.db.batches.updateOne(
              { ...where, version: data.version },
              { $set: fields, $inc: { version: 1 } },
            )
          ).matchedCount
        )
          throw stale();
      } else
        target = (await this.db.batches.create({ ...parent, ...fields })).id;
      await audit(
        this.db,
        o,
        batchId ? "BATCH_UPDATED" : "BATCH_CREATED",
        "batch",
        String(target),
      );
      return { id: String(target) };
    });
  }
  async history(o: Owner, q: unknown, id?: string) {
    const { page, limit, ...filters } = parse(history, q);
    if (id) present(await this.db.inventory.exists(key(o, id)));
    const where = {
      ...o.scope,
      ...filters,
      ...(id ? { inventoryId: id } : {}),
    };
    const rows = await this.db.movements
      .find(where)
      .select(movementFields)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    return {
      items: rows.map(dto),
      page,
      limit,
      total: await this.db.movements.countDocuments(where),
    };
  }
  private async replay(
    o: Owner,
    d: z.infer<typeof movement>,
    fingerprint: string,
  ) {
    const found = await this.db.movements
      .findOne({ ...o.scope, idempotencyKey: d.idempotencyKey })
      .select("fingerprint")
      .lean();
    if (found && found.fingerprint !== fingerprint)
      throw new InputError(
        "idempotencyKey",
        "Key already used for another operation.",
        409,
      );
    return found ? { id: String(found._id) } : null;
  }
  async move(o: Owner, id: string, b: unknown) {
    const input = parse(movement, b);
    const { expectedVersion, expectedBatchVersion, ...d } = input;
    const fingerprint = hash([o.userId, objectId(id), input]);
    try {
      return await inventoryTransaction(this.db, async () => {
        const prior = await this.replay(o, d, fingerprint);
        if (prior) return prior;
        const where = { ...key(o, id), archivedAt: null };
        const item = present(await this.db.inventory.findOne(where).lean());
        if (expectedVersion !== undefined && item.version !== expectedVersion)
          throw stale();
        if (item.availabilityOnly)
          throw new InputError("quantity", "Availability only", 409);
        if (item.tracked !== !!d.batchId)
          throw new InputError(
            "batchId",
            item.tracked
              ? "Select a batch."
              : "Untracked inventory cannot accept a batch.",
          );
        const m = present(
          await this.db.medicines
            .findOne({ ...o.scope, _id: item.medicineId, archivedAt: null })
            .lean(),
        );
        const { factor, quantity } = convert(m, d.unit, d.quantity);
        const parent = { ...o.scope, inventoryId: id };
        const batchRow = d.batchId
          ? present(
              await this.db.batches
                .findOne({ ...parent, _id: d.batchId })
                .lean(),
            )
          : null;
        if (
          expectedBatchVersion !== undefined &&
          batchRow?.version !== expectedBatchVersion
        )
          throw stale();
        if (
          d.type === "OPENING_STOCK" &&
          (await this.db.movements.exists({
            ...parent,
            ...(d.batchId ? { batchId: d.batchId } : {}),
          }))
        )
          throw new InputError(
            "type",
            "Opening stock must be the first movement.",
            409,
          );
        const expired = !!batchRow && batchRow.end < dates().today;
        // Both balances are checked from the same transaction snapshot. A conflicting write retries from a fresh snapshot.
        const next = apply(item, d.type, quantity, expired);
        const after = batchRow
          ? apply(batchRow, d.type, quantity, expired)
          : undefined;
        if (batchRow && after) {
          const updated = await this.db.batches.updateOne(
            {
              ...parent,
              _id: d.batchId,
              version: batchRow.version,
              onHand: batchRow.onHand,
            },
            { $set: after, $inc: { version: 1 } },
          );
          if (!updated.matchedCount) throw stale();
        }
        const updated = await this.db.inventory.updateOne(
          { ...where, version: item.version, onHand: item.onHand },
          {
            $set: { ...next, lastStockUpdatedAt: new Date() },
            $inc: { version: 1 },
          },
        );
        if (!updated.matchedCount) throw stale();
        const row = await this.db.movements.create({
          ...parent,
          ...d,
          fingerprint,
          medicineId: m._id,
          actorId: o.userId,
          quantity,
          entered: d.quantity,
          factor,
          baseUnit: m.baseUnit,
          stripSize: m.stripSize,
          boxSize: m.boxSize,
          medicineName: m.name,
          previousDamaged: item.damaged,
          previousQuarantined: item.quarantined,
          batchDamagedBefore: batchRow?.damaged,
          batchDamagedAfter: after?.damaged,
          batchQuarantinedBefore: batchRow?.quarantined,
          batchQuarantinedAfter: after?.quarantined,
          previous: item.onHand,
          resulting: next.onHand,
          damaged: next.damaged,
          quarantined: next.quarantined,
          batchNumber: batchRow?.number,
          batchBefore: batchRow?.onHand,
          batchAfter: after?.onHand,
        });
        await audit(this.db, o, "STOCK_MOVED", "movement", row.id, [d.type]);
        return { id: String(row.id) };
      });
    } catch (e) {
      if (duplicate(e)) {
        const prior = await this.replay(o, d, fingerprint);
        if (prior) return prior;
      }
      throw e;
    }
  }
}
