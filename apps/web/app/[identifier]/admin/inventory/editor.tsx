"use client";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { confirmAction } from "@/app/confirmation";
import type { Vault } from "@/pwa/drafts";
import { useCopy } from "@/i18n/copy";

import { useEffect, useRef, useState } from "react";
import { Button } from "@pharmora/ui";
import type { Medicine, InventoryItem, StockBatch } from "@pharmora/types";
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
  ["visible", "Public visibility", ["Hidden", "Show"]],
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
        ["tracked", "Tracking mode *", ["By batch", "Untracked"]],
        ...settings,
      ],
      note:
        e.med.name +
        ui(
          " · Tracking mode is permanent. Start at zero and record opening stock separately.",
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
      e.type === "STOCK_IN"
        ? "Add Stock"
        : e.type === "STOCK_OUT"
          ? "Deduct stock"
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
  saved: (id: string) => void;
}) {
  const ui = useCopy();

  const { request, data: workspace } = useOwner();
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
  const tick = useSuccess();
  async function cancel() {
    if (!busy && (!dirty || (await confirmAction(ui("Discard changes?")))))
      close();
  }
  async function submit(localCreatedAt?: number) {
    if (
      record &&
      "visible" in record &&
      record.visible &&
      values.visible === "Hidden" &&
      !(await confirmAction(ui("Hide record"), { hold: true }))
    )
      return;
    if (
      edit.kind === "state" &&
      !edit.row.archivedAt &&
      !(await confirmAction(ui("Archive record?"), {
        hold: true,
        label: ui("Archive"),
      }))
    )
      return;
    const local = localCreatedAt !== undefined;
    if (
      !local &&
      edit.kind === "move" &&
      prefs?.confirm &&
      !(await confirmAction(
        ui("Confirm") + " · " + values.quantity + " · " + values.type,
      ))
    )
      return;
    if (busy) return;
    lock(true);
    fail(undefined);
    try {
      const data: Record<string, unknown> = { ...payload(values), ...extra };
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
      tick.mark();
      await new Promise((resolve) => setTimeout(resolve, 650));
      saved(r.id);
    } catch (e) {
      fail(e);
      lock(false);
    }
  }
  const m = edit.kind === "move" ? edit.item.medicine : null;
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
        <Fields
          spec={spec.filter(
            ([key]) =>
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
          )}
          values={values}
          error={error}
          change={(key, v) => {
            mark(true);
            set({ ...values, [key]: v });
          }}
        />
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
          <p role="alert" className="text-red-700 dark:text-red-300">
            {ui(message(error))}
          </p>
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
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => void submit(Date.now())}
            >
              {ui("Save local draft")}
            </Button>
          )}
          <AnimatedButton
            busy={busy && !tick.success}
            success={tick.success}
            disabled={busy || offline}
          >
            {edit.kind === "state"
              ? ui("Confirm")
              : edit.kind === "move"
                ? ui("Confirm movement")
                : ui("Save")}
          </AnimatedButton>
        </div>
      </form>
    </dialog>
  );
}
