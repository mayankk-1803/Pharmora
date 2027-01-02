"use client";
import { captureSuccess } from "@/app/burst";

import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { confirmAction } from "@/app/confirmation";
import type { Vault } from "@/pwa/drafts";
import { problemCode, FieldError } from "@/app/errors";
import { useLocale } from "next-intl";
import { useCopy } from "@/i18n/copy";

import { Catalogue } from "../../assistance";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@pharmora/ui";
import type {
  Medicine,
  InventoryItem,
  StockBatch,
  StockPage,
} from "@pharmora/types";
import {
  Fields,
  type Spec,
  type Values,
  message,
  useOwner,
  useDirty,
} from "../controls";

export const forms = [
  "Tablet",
  "Capsule",
  "Syrup",
  "Injection",
  "Cream",
  "Ointment",
  "Drops",
  "Inhaler",
  "Other",
];
const units = [
  "TABLET",
  "CAPSULE",
  "BOTTLE",
  "TUBE",
  "VIAL",
  "AMPOULE",
  "INHALER",
  "SACHET",
  "SYRINGE",
  "PIECE",
];
export const moves = [
  "STOCK_IN",
  "OPENING_STOCK",
  "STOCK_OUT",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "RETURN_IN",
  "RETURN_OUT",
  "DAMAGED",
  "QUARANTINED",
  "RELEASED_FROM_QUARANTINE",
  "EXPIRED_REMOVAL",
  "DAMAGED_REMOVAL",
  "QUARANTINE_REMOVAL",
];
const product: Spec[] = [
  ["name", "Medicine name *"],
  ["brand", "Brand name"],
  ["generic", "Generic name *"],
  [
    "composition",
    "Composition · ingredient | strength | unit per line *",
    "textarea",
  ],
  ["manufacturer", "Manufacturer *"],
  ["marketer", "Marketer"],
  ["category", "Category *"],
  ["form", "Dosage form *", forms],
  ["packaging", "Packaging type *"],
  ["baseUnit", "Base stock unit *", units],
  ["content", "Sealed contents (e.g. 100 ml or 20 g)"],
  ["stripSize", "Units per strip", "number"],
  ["boxSize", "Strips per box, or units if no strip", "number"],
  ["barcode", "Barcode"],
  ["sku", "SKU"],
  ["productId", "Product identifier"],
  ["classification", "Prescription class (owner supplied)"],
  ["description", "Description", "textarea"],
];
const prices: Spec[] = [
  ["mrp", "MRP (₹)"],
  ["purchase", "Purchase price (₹)"],
  ["ptr", "PTR (₹)"],
  ["ptc", "PTC (₹)"],
];
const settings: Spec[] = [
  ["threshold", "Low-stock threshold *", "number"],
  ["warningDays", "Expiry warning in days *", ["30", "60", "90"]],
  ["location", "Storage location"],
  ["visible", "Website visibility", ["Hidden", "Show"]],
  ...prices,
  ["hospital", "Hospital price (₹)"],
];
const batchSpec: Spec[] = [
  ["number", "Batch number *"],
  ["received", "Received *", "date"],
  ["manufactured", "Manufactured", "date"],
  ["expiry", "Expiry · YYYY-MM or YYYY-MM-DD *"],
  ["supplier", "Supplier reference"],
  ...prices,
];
const money = ["mrp", "purchase", "hospital", "ptr", "ptc"];
type Target = InventoryItem | Medicine;
export type Edit =
  | { kind: "medicine"; med?: Medicine }
  | { kind: "attach"; med: Medicine }
  | { kind: "settings"; item: InventoryItem }
  | { kind: "batch"; item: InventoryItem; batch?: StockBatch }
  | { kind: "move"; item: InventoryItem; batch?: StockBatch; type: string }
  | { kind: "state"; row: Target };
export type Open = (edit: Edit) => void;
function describe(
  e: Edit,
  ui: (text: string) => string,
): {
  title: string;
  path: string;
  spec: Spec[];
  record?: Target | StockBatch;
  note: string;
  extra?: object;
} {
  if (e.kind === "state") {
    const action = e.row.archivedAt ? "restore" : "archive";
    return {
      title: action === "archive" ? "Archive record?" : "Restore record?",
      path:
        ("medicine" in e.row ? "inventory/" : "medicines/") +
        e.row.id +
        "/" +
        action,
      note:
        ("medicine" in e.row ? e.row.medicine.name : e.row.name) +
        " · " +
        ui(
          action === "archive"
            ? "Archive this record and retain stock history."
            : "Restore this record and retain stock history.",
        ),
      spec: [],
      extra: { version: e.row.version },
    };
  }
  if (e.kind === "medicine")
    return {
      title: e.med ? "Edit medicine" : "Add Medicine",
      path: e.med ? "medicines/" + e.med.id : "medicines",
      record: e.med,
      spec: product,
      note: e.med?.linked
        ? "Identity and conversions are locked for linked medicines."
        : "Use whole sealed units. Leave unused pack levels blank. Attach a private photo from the catalogue after saving.",
    };
  if (e.kind === "attach")
    return {
      title: "Add to inventory",
      path: "inventory",
      spec: [
        [
          "tracked",
          "Tracking mode *",
          ["By batch", "Untracked", "Availability only"],
        ],
        ...settings,
      ],
      note:
        e.med.name +
        ui(
          " · Tracking mode is permanent. Availability only never records quantities.",
        ),
      extra: { medicineId: e.med.id },
    };
  const path = "inventory/" + e.item.id;
  if (e.kind === "settings")
    return {
      title: "Inventory settings",
      path,
      spec: settings,
      record: e.item,
      note: e.item.medicine.name + ui(" · Prices are in INR per base unit."),
    };
  if (e.kind === "batch")
    return {
      title: e.batch ? "Edit batch" : "Add batch",
      path: path + "/batches" + (e.batch ? "/" + e.batch.id : ""),
      spec: batchSpec,
      record: e.batch,
      note: "Batch number and expiry lock after the first movement. Month-only expiry includes the entire month in India.",
    };
  const m = e.item.medicine;
  return {
    title:
      e.type === "OPENING_STOCK"
        ? "Opening stock"
        : e.type === "STOCK_IN"
          ? "Add Stock"
          : e.type === "STOCK_OUT"
            ? "Reduce stock"
            : "Record movement",
    path: path + "/movements",
    spec: [
      ["type", "Movement *", moves],
      ["quantity", "Whole quantity *", "number"],
      [
        "unit",
        "Entered unit *",
        [
          m.baseUnit,
          ...(m.stripSize ? ["STRIP"] : []),
          ...(m.boxSize ? ["BOX"] : []),
        ],
      ],
      ["reason", "Reason or reference *", "textarea"],
    ],
    extra: e.batch ? { batchId: e.batch.id } : {},
    note: [
      m.name,
      e.batch && ui("Batch") + " " + e.batch.number,
      e.item.fefo && ui("FEFO recommendation") + " " + e.item.fefo,
      (e.batch ?? e.item).available + " " + ui("available"),
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
function initial(spec: Spec[], record: object = {}, type?: string): Values {
  const source = new Map<string, unknown>(Object.entries(record));
  return Object.fromEntries(
    spec.map(([key, , options]) => {
      const v = source.get(key);
      if (key === "visible") return [key, v ? "Show" : "Hidden"];
      if (key === "received" && !v)
        return [
          key,
          new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
            new Date(),
          ),
        ];
      if (key === "type") return [key, type ?? "STOCK_IN"];
      if (money.includes(key) && typeof v === "number")
        return [key, (v / 100).toFixed(2)];
      return [
        key,
        String(
          v ??
            (Array.isArray(options)
              ? options[0]
              : key === "threshold"
                ? "0"
                : ""),
        ),
      ];
    }),
  );
}
function payload(values: Values) {
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => {
      if (money.includes(k)) {
        if (!v.trim()) return [k, null];
        if (!/^\d+(\.\d{1,2})?$/.test(v.trim()))
          throw Error(
            "Enter a positive INR amount with up to two decimal places.",
          );
        const [rupees, paise = ""] = v.trim().split(".");
        return [k, Number(rupees + paise.padEnd(2, "0"))];
      }
      if (
        [
          "stripSize",
          "boxSize",
          "threshold",
          "quantity",
          "warningDays",
        ].includes(k)
      )
        return [k, v ? Number(v) : null];
      if (k === "visible") return [k, v === "Show"];
      if (k === "tracked") return [k, v === "By batch"];
      return [k, v];
    }),
  );
}
export function Editor({
  vault,
  queued,
  edit,
  close,
  saved,
}: {
  vault?: Vault;
  queued: () => void;
  edit: Edit;
  close: () => void;
  saved: (id: string, next?: Edit, partial?: boolean) => void;
}) {
  const ui = useCopy();

  const hi = useLocale() === "hi";
  const { request, data: workspace, base } = useOwner();
  const lookup = useCallback(
    <T,>(path: string) => request<T>("dashboard/" + path),
    [request],
  );
  const editedFields = useRef(new Set<string>());
  const prefs = workspace.inventoryDefaults;
  const ref = useRef<HTMLDialogElement>(null);
  const { spec, title, path, note, record, extra } = describe(
    edit.kind === "move" && prefs?.fefo === false
      ? { ...edit, item: { ...edit.item, fefo: undefined } }
      : edit,
    ui,
  );
  const [values, set] = useState(() =>
    initial(
      spec,
      edit.kind === "attach" && prefs
        ? {
            ...prefs,
            visible: workspace.role === "PHARMACY_OWNER" && prefs.visible,
            tracked: prefs.tracked ? "By batch" : "Untracked",
          }
        : record,
      edit.kind === "move" ? edit.type : undefined,
    ),
  );
  const listing =
    edit.kind === "attach" && values.tracked === "Availability only";
  const canContinue =
    !listing &&
    ((edit.kind === "medicine" && !edit.med) ||
      (workspace.permissions?.includes("adjust") &&
        (edit.kind === "attach" || (edit.kind === "batch" && !edit.batch))));
  const [follow, continueWithStock] = useState(
    edit.kind === "medicine" && !edit.med,
  );
  const [dirty, mark] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState<unknown>();
  const [offline, offlineChange] = useState(false);
  useEffect(() => {
    const sync = () =>
      offlineChange(
        !navigator.onLine ||
          document.documentElement.dataset.connection === "offline",
      );
    sync();
    window.addEventListener("pharmora-connection", sync);
    window.addEventListener("offline", sync);
    window.addEventListener("online", sync);
    return () => {
      window.removeEventListener("pharmora-connection", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("online", sync);
    };
  }, []);
  const retry = useRef<{ body: string; key: string } | null>(null);
  useDirty(dirty);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const tick = useSuccess(),
    [drafting, setDrafting] = useState(false);
  async function cancel() {
    if (!busy && (!dirty || (await confirmAction(ui("Discard changes?")))))
      close();
  }
  async function submit(localCreatedAt?: number) {
    if (
      values.visible === "Show" &&
      workspace.role === "PHARMACY_OWNER" &&
      !(record && "visible" in record && record.visible) &&
      !(await confirmAction(
        ui(
          "Show medicine details and availability publicly? Exact quantities and costs stay private.",
        ),
        { label: ui("Show on website") },
      ))
    )
      return;
    const local = localCreatedAt !== undefined;
    if (
      !local &&
      edit.kind === "move" &&
      (prefs?.confirm || values.type.startsWith("ADJUSTMENT_")) &&
      !(await confirmAction(
        ui("Confirm") +
          " · " +
          edit.item.medicine.name +
          " · " +
          values.quantity +
          " " +
          ui(values.unit) +
          " · " +
          ui(values.type),
      ))
    )
      return;
    if (busy) return;
    setDrafting(!!local);
    lock(true);
    fail(undefined);
    try {
      const data: Record<string, unknown> = {
        ...payload(
          listing
            ? { tracked: values.tracked, visible: values.visible }
            : values,
        ),
        ...extra,
      };
      if (listing)
        Object.assign(data, {
          availabilityOnly: true,
          threshold: 0,
          warningDays: 30,
          location: "",
          purchase: null,
          hospital: null,
          mrp: null,
          ptc: null,
          ptr: null,
        });
      if (record) data.version = record.version;
      if (edit.kind === "move") {
        data.expectedVersion = edit.item.version;
        if (edit.batch) data.expectedBatchVersion = edit.batch.version;
        const body = JSON.stringify(data);
        if (retry.current?.body !== body)
          retry.current = { body, key: crypto.randomUUID() };
        data.idempotencyKey = retry.current.key;
        if (local && vault) {
          const quantity = Number(values.quantity);
          if (
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            !values.reason.trim() ||
            values.reason.trim().length > 300
          )
            throw Error(
              "Enter a whole positive quantity and a reason of up to 300 characters.",
            );
          await vault.put({
            item: edit.item.id,
            name: edit.item.medicine.name,
            batch: edit.batch?.number,
            created: localCreatedAt,
            body: {
              type: values.type,
              quantity,
              unit: values.unit,
              reason: values.reason,
              batchId: edit.batch?.id,
              expectedVersion: edit.item.version,
              expectedBatchVersion: edit.batch?.version,
              idempotencyKey: retry.current.key,
            },
          });
          await tick.complete();
          queued();
          return;
        }
      }
      if (local || offline || !navigator.onLine)
        throw Error("Reconnect to save server changes.");
      const r = await request<{ id: string }>(
        path,
        record ? "PATCH" : "POST",
        data,
      );
      mark(false);
      await tick.complete();
      if (edit.kind === "medicine" || edit.kind === "settings")
        captureSuccess(document.querySelector('[data-pop="inventory"]'))(
          edit.kind === "medicine" && !record ? "standard" : "subtle",
        );
      if (follow && canContinue) {
        // Re-read committed versions. A failed follow-up read must never resubmit a write.
        try {
          if (edit.kind === "medicine") {
            const med = await request<Medicine>("medicines/" + r.id);
            return saved(r.id, { kind: "attach", med });
          }
          if (edit.kind === "attach" || edit.kind === "batch") {
            const id = edit.kind === "attach" ? r.id : edit.item.id;
            const item = await request<InventoryItem>("inventory/" + id);
            if (edit.kind === "attach" && item.tracked)
              return saved(r.id, { kind: "batch", item });
            if (edit.kind === "batch") {
              const batches = await request<StockPage<StockBatch>>(
                "inventory/" + id + "/batches?page=1",
              );
              const batch = batches.items.find((b) => b.id === r.id);
              if (!batch) return saved(r.id, undefined, true);
              return saved(r.id, {
                kind: "move",
                item,
                batch,
                type: "OPENING_STOCK",
              });
            }
            return saved(r.id, { kind: "move", item, type: "OPENING_STOCK" });
          }
        } catch {
          return saved(r.id, undefined, true);
        }
      }
      saved(r.id);
    } catch (e) {
      fail(e);
      lock(false);
    }
  }
  const shown = spec.filter(
    ([key]) =>
      (!listing || key === "visible" || key === "tracked") &&
      (key !== "visible" || workspace.role === "PHARMACY_OWNER") &&
      !(
        edit.kind === "medicine" &&
        edit.med?.linked &&
        [
          "name",
          "composition",
          "manufacturer",
          "form",
          "baseUnit",
          "stripSize",
          "boxSize",
          "content",
        ].includes(key)
      ),
  );
  const optional = ["medicine", "batch", "attach", "settings"].includes(
    edit.kind,
  )
    ? shown.filter(([key, label]) => key !== "visible" && !label.endsWith("*"))
    : [];
  const essential = shown.filter((field) => !optional.includes(field));
  const renderFields = (items: Spec[]) =>
    items.length ? (
      <Fields
        spec={items}
        values={values}
        error={error}
        change={(key, v) => {
          mark(true);
          editedFields.current.add(key);
          const defaults: Record<string, string> = {
            Tablet: "TABLET",
            Capsule: "CAPSULE",
            Syrup: "BOTTLE",
            Injection: "VIAL",
            Cream: "TUBE",
            Ointment: "TUBE",
            Drops: "BOTTLE",
            Inhaler: "INHALER",
          };
          set({
            ...values,
            [key]: v,
            ...(key === "form" &&
            !editedFields.current.has("baseUnit") &&
            defaults[v]
              ? { baseUnit: defaults[v] }
              : {}),
          });
        }}
      />
    ) : null;
  const m = edit.kind === "move" ? edit.item.medicine : null;
  const code = problemCode(error);
  const duplicate =
    code === "DUPLICATE_MEDICINE" || code === "DUPLICATE_INVENTORY";
  const target =
    duplicate && error instanceof FieldError
      ? error.targetId
      : edit.kind === "move" &&
          (code === "INSUFFICIENT_STOCK" ||
            code === "STOCK_RANGE" ||
            code === "STALE_RECORD")
        ? edit.item.id
        : undefined;
  const factor =
    values.unit === "BOX"
      ? (m?.boxSize ?? 1) * (m?.stripSize ?? 1)
      : values.unit === "STRIP"
        ? (m?.stripSize ?? 1)
        : 1;
  return (
    <dialog
      ref={ref}
      aria-labelledby="edit-title"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,44rem)] rounded-2xl bg-card text-foreground backdrop:bg-plum-950/55"
    >
      <form
        className="grid gap-5 p-4 sm:p-7 text-sm wrap-anywhere"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h2 id="edit-title" className="font-bold text-xl">
          {ui(title)}
        </h2>
        {offline && (
          <p
            role="status"
            className="bg-amber-100 text-amber-950 p-3 rounded-xl"
          >
            {ui(
              "Offline · Stock is unconfirmed. Only local drafts are available.",
            )}
          </p>
        )}
        <p className="text-secondary">
          {edit.kind === "batch" || edit.kind === "medicine" ? ui(note) : note}
        </p>
        {edit.kind === "medicine" &&
          !edit.med &&
          workspace.role === "PHARMACY_OWNER" && (
            <Catalogue
              call={lookup}
              pick={(product) => {
                mark(true);
                set({
                  ...initial(spec),
                  ...Object.fromEntries(
                    Object.entries(values).filter(([key]) =>
                      editedFields.current.has(key),
                    ),
                  ),
                  ...Object.fromEntries(
                    Object.entries(product)
                      .filter(
                        ([k, v]) =>
                          k in values &&
                          v != null &&
                          v !== "" &&
                          !editedFields.current.has(k),
                      )
                      .map(([k, v]) => [k, String(v ?? "")]),
                  ),
                });
              }}
            />
          )}
        {renderFields(essential)}
        {optional.length > 0 && (
          <details className="rounded-xl bg-muted p-3">
            <summary className="cursor-pointer font-semibold py-2">
              {ui("Additional details (optional)")}
            </summary>
            {renderFields(optional)}
          </details>
        )}
        {edit.kind === "medicine" && Number(values.boxSize) > 0 && (
          <p aria-live="polite">
            {ui("Units per box")} ·{" "}
            {Number(values.boxSize) * (Number(values.stripSize) || 1)}{" "}
            {ui(values.baseUnit)}
          </p>
        )}
        {canContinue && (
          <label className="flex items-center gap-3 min-h-11">
            <input
              type="checkbox"
              checked={follow}
              onChange={(e) => continueWithStock(e.target.checked)}
            />
            {ui(
              edit.kind === "medicine"
                ? "Continue to inventory after saving"
                : "Continue to opening stock after saving",
            )}
          </label>
        )}
        {m && (
          <div className="rounded-xl p-3 bg-muted" aria-live="polite">
            {Number(values.quantity) * factor} {m.baseUnit}{" "}
            {ui("· This creates a permanent entry.")}{" "}
            {values.type === "RETURN_IN"
              ? ui("Returns enter quarantine until inspected.")
              : values.type === "RELEASED_FROM_QUARANTINE"
                ? ui("Release only after inspecting condition and expiry.")
                : ""}
          </div>
        )}
        {!!error && (
          <div role="alert" className="problem">
            {ui(message(error))}
            {target && (
              <a
                className="block underline font-semibold mt-2"
                target="_blank"
                rel="noopener noreferrer"
                href={
                  base +
                  "/inventory?kind=" +
                  (code === "DUPLICATE_MEDICINE" ? "medicines" : "inventory") +
                  "&record=" +
                  target +
                  (duplicate ? "" : "&stock=manage")
                }
              >
                {duplicate
                  ? hi
                    ? "दवा देखें"
                    : "View Medicine"
                  : hi
                    ? "स्टॉक प्रबंधित करें"
                    : "Manage Stock"}{" "}
                <span className="text-xs">{hi ? "(नया टैब)" : "(new tab)"}</span>
              </a>
            )}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="ghost"
            type="button"
            disabled={busy}
            onClick={cancel}
          >
            {ui("Cancel")}
          </Button>
          {vault && m && (
            <AnimatedButton
              busy={drafting && busy && !tick.success}
              success={drafting && tick.success}
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => void submit(Date.now())}
            >
              {ui("Save local draft")}
            </AnimatedButton>
          )}
          <AnimatedButton
            data-pop="inventory"
            data-liquid={
              ["medicine", "settings"].includes(edit.kind)
                ? "subtle"
                : undefined
            }
            busy={!drafting && busy && !tick.success}
            success={!drafting && tick.success}
            disabled={busy || offline}
          >
            {edit.kind === "state"
              ? ui(edit.row.archivedAt ? "Restore" : "Archive")
              : edit.kind === "move"
                ? ui("Update stock")
                : follow && canContinue
                  ? ui("Save and continue")
                  : ui("Save")}
          </AnimatedButton>
        </div>
      </form>
    </dialog>
  );
}
