import { Injectable } from "@nestjs/common";
import { Store } from "../auth/store";
import { InputError, parse, type Owner } from "../management/scope";
import { windowDates } from "../management/rules";
import { InventoryService, CatalogueService } from "../inventory/service";
import {
  apply,
  attach,
  batch,
  convert,
  expiryEnd,
  hash,
  identify,
  medicine,
  normalize,
} from "../inventory/rules";
import type { Mode, Values } from "../../../../packages/types/imports";

function fail(field: string, detail: string): never {
  throw new InputError(field, detail);
}
function integer(v: string, key: string) {
  if (!/^\d+$/.test(v) || !Number.isSafeInteger(Number(v)))
    fail(key, "Enter a whole non-negative number.");
  return Number(v);
}
function price(v: string, key: string) {
  if (!v) return null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(v))
    fail(key, "Use INR per base unit with up to two decimals.");
  return Math.round(Number(v) * 100);
}
function product(v: Values, old?: Record<string, unknown>) {
  const data: Record<string, unknown> = {};
  for (const k of Object.keys(medicine.shape)) {
    if (old?.[k] != null) data[k] = old[k];
    if (v[k])
      data[k] = ["stripSize", "boxSize"].includes(k) ? integer(v[k], k) : v[k];
  }
  data.name ??= v.brand;
  if (v.strengthUnit && !/^\d+(?:\.\d+)?$/.test(v.strength || ""))
    fail("strength", "Enter only the number when strength unit is mapped.");
  if (v.strength) {
    const m = /^(\d+(?:\.\d+)?)\s*([a-zA-Zµμ%/]+)$/.exec(
      v.strength + (v.strengthUnit || ""),
    );
    if (!m || v.composition?.includes("|"))
      fail(
        "strength",
        "Use a strength such as 10 mg with one ingredient, or supply composition alone.",
      );
    data.composition = [
      v.composition || v.generic || data.generic,
      m[1],
      m[2],
    ].join(" | ");
  }
  data.generic ??= String(data.composition ?? "")
    .split("|")[0]
    .trim();
  if (typeof data.baseUnit === "string")
    data.baseUnit = data.baseUnit.toUpperCase();
  if (typeof data.form === "string")
    data.form = data.form[0].toUpperCase() + data.form.slice(1).toLowerCase();
  return parse(medicine, data);
}
@Injectable()
export class Planner {
  constructor(
    private db: Store,
    private catalogue: CatalogueService,
    private inventory: InventoryService,
  ) {}
  async plan(o: Owner, mode: Mode, v: Values) {
    for (const [field, value] of Object.entries(v))
      if (/^[=+@]|^-(?!\d)|[<>\x00]/.test(value))
        fail(field, "Plain values only.");
    v = { ...v };
    const month = /^(0?[1-9]|1[012])[/-](\d{4})$/.exec(v.expiry ?? "");
    if (month) v.expiry = month[2] + "-" + month[1].padStart(2, "0");
    const scope = o.scope,
      create = mode === "CREATE" || mode === "LISTING",
      update = mode === "UPDATE";
    const name = v.name || v.brand;
    if (!name && !v.sku) fail("name", "Provide a name or SKU.");
    const matches = await this.db.medicines
      .find({
        ...scope,
        ...(v.sku ? { sku: v.sku } : { normalizedName: normalize(name) }),
      })
      .limit(2)
      .lean();
    const old = matches[0];
    if (create && v.sku && old) fail("sku", "SKU already registered.");
    if (!create && (!old || matches.length !== 1 || old.archivedAt))
      fail("sku", "Choose one active medicine by exact SKU or unique name.");
    if (!create && v.name && old.normalizedName !== normalize(v.name))
      fail("name", "SKU and medicine name disagree.");
    const med = product(v, create ? undefined : old);
    const identity = identify(med).identity;
    if (create && (await this.db.medicines.exists({ ...scope, identity })))
      fail("name", "Duplicate medicine identity.");
    if (!create && old.identity !== identity)
      fail(
        "name",
        "Composition, manufacturer or pack differs from the catalogue.",
      );
    const item = create
      ? null
      : await this.db.inventory
          .findOne({ ...scope, medicineId: old._id })
          .lean();
    if (item?.visible)
      fail(
        "visibility",
        "Make this item private in Inventory before importing changes.",
      );
    if (item?.archivedAt || (!create && !update && !item))
      fail("name", "Active inventory required.");
    const base = create ? identity : String(old._id);
    const snapshot = [
      base,
      create ? 0 : old.version,
      item ? String(item._id) : "",
      item?.tracked,
      item?.visible,
    ];
    if (update) {
      if (
        [
          "quantity",
          "number",
          "expiry",
          "received",
          "mrp",
          "ptr",
          "ptc",
          "purchase",
          "unit",
        ].some((k) => v[k])
      )
        fail(
          "quantity",
          "Unmap stock, batch and price fields for catalogue updates.",
        );
      const changes = Object.entries(med).filter(
        ([k, value]) =>
          String(old[k as keyof typeof old] ?? "") !== String(value ?? ""),
      );
      if (!changes.length) fail("name", "No catalogue changes detected.");
      return {
        keys: [base],
        snapshot: hash([...snapshot, item?.version]),
        proposal:
          "Update " +
          med.name +
          " · " +
          changes
            .map(
              ([k, value]) =>
                k +
                ": " +
                String(old[k as keyof typeof old] ?? "—") +
                " → " +
                String(value),
            )
            .join(", "),
        run: async () => {
          if (item)
            await this.inventory.reservePrivate(
              o,
              String(item._id),
              item.version,
            );
          return this.catalogue.save(o, { ...med, version: old.version }, base);
        },
      };
    }
    if (mode === "LISTING") {
      if (
        [
          "quantity",
          "unit",
          "number",
          "received",
          "expiry",
          "purchase",
          "mrp",
          "ptr",
          "ptc",
        ].some((k) => v[k])
      )
        fail("quantity", "Remove stock columns for availability listings.");
      return {
        keys: [base],
        snapshot: hash([...snapshot, med]),
        proposal: "Availability only · " + med.name,
        run: async () => {
          const saved = await this.catalogue.save(o, med);
          await this.inventory.add(o, {
            medicineId: saved.id,
            availabilityOnly: true,
            tracked: false,
            threshold: 0,
            warningDays: 30,
            visible: false,
            mrp: null,
            purchase: null,
            hospital: null,
            ptr: null,
            ptc: null,
          });
        },
      };
    }
    if (item?.availabilityOnly) fail("quantity", "Availability only");
    const tracked = create ? !!v.number : !!item?.tracked;
    if (
      !create &&
      v.category &&
      normalize(v.category) !== normalize(old.category ?? "")
    )
      fail("category", "Category mismatch. Use update mode to change it.");
    if (
      !create &&
      v.packaging &&
      normalize(v.packaging) !== normalize(old.packaging ?? "")
    )
      fail("packaging", "Packaging mismatch.");
    if (!create && v.brand && v.brand !== old.brand && v.brand !== old.name)
      fail("brand", "Brand mismatch.");
    if (
      !create &&
      v.generic &&
      normalize(v.generic) !== normalize(old.generic ?? "")
    )
      fail("generic", "Generic name mismatch.");
    if (
      tracked !== !!v.number ||
      (!tracked && (v.expiry || v.received || mode === "BATCH"))
    )
      fail("number", "Check tracking mode and batch number.");
    const newBatch = tracked && (create || mode === "BATCH");
    const prior =
      tracked && !create
        ? await this.db.batches
            .findOne({
              ...scope,
              inventoryId: item!._id,
              normalized: normalize(v.number),
            })
            .lean()
        : null;
    if (newBatch && prior) fail("number", "Batch already exists.");
    if (tracked && !newBatch && !prior)
      fail("number", "Existing batch required.");
    if (prior && v.expiry && v.expiry !== prior.expiry)
      fail("expiry", "Expiry differs from this batch.");
    if (
      !create &&
      !newBatch &&
      ["mrp", "ptr", "ptc", "purchase", "received"].some((k) => v[k])
    )
      fail("mrp", "Unmap prices and receipt date for existing stock.");
    const prices = {
      mrp: price(v.mrp, "mrp"),
      ptr: price(v.ptr, "ptr"),
      ptc: price(v.ptc, "ptc"),
      purchase: price(v.purchase, "purchase"),
    };
    const today = windowDates("Asia/Kolkata", 30).today;
    const batchData = newBatch
      ? parse(batch, {
          ...prices,
          number: v.number,
          expiry: v.expiry,
          received: v.received || today,
        })
      : null;
    if (batchData && batchData.received > today)
      fail("received", "Future receipt date.");
    const settings = create
      ? parse(attach, {
          ...prices,
          medicineId: "000000000000000000000000",
          tracked,
          threshold: 0,
          warningDays: 30,
          visible: false,
        })
      : null;
    const balance = prior ??
      (!tracked ? item : null) ?? { onHand: 0, damaged: 0, quarantined: 0 };
    const expired =
      (prior?.end ?? (batchData ? expiryEnd(batchData.expiry) : today)) < today;
    if (expired)
      fail("expiry", "Expired batch. Review separately in Inventory.");
    const entered = integer(
      v.quantity || (create || newBatch ? "0" : ""),
      "quantity",
    );
    const unit = v.unit?.toUpperCase() || med.baseUnit;
    const quantity =
      convert(med, unit, entered || 1).quantity * (entered ? 1 : 0);
    const delta = mode === "RECONCILE" ? quantity - balance.onHand : quantity;
    if (!delta && !create && !newBatch) fail("quantity", "No stock change.");
    const type =
      mode === "RECONCILE"
        ? delta < 0
          ? "ADJUSTMENT_OUT"
          : "ADJUSTMENT_IN"
        : create || newBatch
          ? "OPENING_STOCK"
          : "STOCK_IN";
    const next = apply(balance, type, Math.abs(delta), false);
    if (item && tracked) apply(item, type, Math.abs(delta), false);
    const proposal = [
      create
        ? tracked
          ? "Create private tracked medicine"
          : "Create private untracked medicine"
        : newBatch
          ? "Create batch"
          : mode === "RECONCILE"
            ? "Reconcile physical count"
            : "Add stock",
      med.name,
      med.manufacturer,
      med.composition,
      v.number,
      prior?.expiry ?? batchData?.expiry,
      batchData ? "Received " + batchData.received : "",
      ...Object.entries(prices)
        .filter(([, p]) => p != null)
        .map(([k, p]) => k.toUpperCase() + " ₹" + Number(p) / 100),
      unit !== med.baseUnit
        ? entered + " " + unit + " = " + quantity + " " + med.baseUnit
        : "",
      balance.onHand + " → " + next.onHand + " " + med.baseUnit,
    ]
      .filter(Boolean)
      .join(" · ");
    const keys = create
      ? [identity, ...(v.sku ? ["sku-" + v.sku] : [])]
      : [base + "-" + normalize(v.number || "")];
    return {
      keys,
      proposal,
      snapshot: hash([
        ...snapshot,
        prior ? String(prior._id) : "",
        prior?.version ?? (!tracked ? item?.version : 0),
        balance.onHand,
        proposal,
      ]),
      run: async (key: string) => {
        let id = String(item?._id);
        if (settings) {
          const saved = await this.catalogue.save(o, med);
          id = (
            await this.inventory.add(o, { ...settings, medicineId: saved.id })
          ).id;
        }
        const batchId = batchData
          ? (await this.inventory.saveBatch(o, id, batchData)).id
          : prior
            ? String(prior._id)
            : undefined;
        if (delta)
          await this.inventory.move(o, id, {
            batchId,
            type,
            quantity: mode === "RECONCILE" ? Math.abs(delta) : entered,
            unit: mode === "RECONCILE" ? med.baseUnit : unit,
            idempotencyKey: key,
            reason: "Approved Smart Import " + key,
          });
      },
    };
  }
}
