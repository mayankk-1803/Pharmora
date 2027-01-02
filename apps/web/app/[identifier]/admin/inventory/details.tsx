"use client";
import { Removal } from "../removal";

import { useCopy, useIndia } from "@/i18n/copy";

import { useState, useEffect, useRef } from "react";
import { Button, Card } from "@pharmora/ui";
import type {
  InventoryItem,
  Medicine,
  Movement,
  StockPage,
  StockBatch,
} from "@pharmora/types";
import { Block, control, useResource, useOwner } from "../controls";
import { Uploads } from "../uploads";
import { moves, type Open } from "./editor";

export function pack(m: Medicine) {
  return [
    m.packaging,
    m.content,
    m.baseUnit,
    m.stripSize && m.stripSize + " per strip",
    m.boxSize && m.boxSize * (m.stripSize ?? 1) + " per box",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function Pager({
  data,
  change,
}: {
  data: StockPage<unknown>;
  change: (n: number) => void;
}) {
  const ui = useCopy();

  const { page, total, limit } = data;
  return (
    <nav
      aria-label={ui("Results pages")}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <Button
        variant="ghost"
        disabled={page === 1}
        onClick={() => change(page - 1)}
      >
        {ui("Previous")}
      </Button>
      <span>
        {total} {ui("results · Page")} {page} {ui("of")}{" "}
        {Math.max(1, Math.ceil(total / limit))}
      </span>
      <Button
        variant="ghost"
        disabled={page * limit >= total}
        onClick={() => change(page + 1)}
      >
        {ui("Next")}
      </Button>
    </nav>
  );
}
export function Status({ item }: { item: InventoryItem }) {
  const ui = useCopy();

  return (
    <span
      className={
        "inline-block rounded-lg px-2 py-1 font-semibold text-xs " +
        (item.status === "IN_STOCK" || item.status === "REPORTED_AVAILABLE"
          ? "bg-emerald-100 text-emerald-900"
          : item.status === "LOW_STOCK"
            ? "bg-amber-100 text-amber-900"
            : "bg-muted text-foreground")
      }
    >
      {ui(item.status.replaceAll("_", " "))}
    </span>
  );
}
export function ProductDetails({
  med,
  open,
  manageStock,
}: {
  med: Medicine;
  open: Open;
  manageStock?: (id: string) => void;
}) {
  const grants = useOwner().data.permissions;
  const india = useIndia();
  const ui = useCopy();

  return (
    <Block title={med.name}>
      <div className="grid gap-4">
        <p>
          {med.generic} · {med.form} · {med.category}
        </p>
        <p className="whitespace-pre-line">{med.composition}</p>
        {med.brand && (
          <p>
            {ui("Brand ·")} {med.brand}
          </p>
        )}
        <p>{pack(med)}</p>
        <p>
          {ui("Made by")} {med.manufacturer}{" "}
          {med.marketer && ui(" · Marketed by ") + med.marketer}
        </p>
        <p>
          {ui("Barcode")} {med.barcode || "—"} {ui("· SKU")} {med.sku || "—"}{" "}
          {ui("· Product ID")} {med.productId || "—"}
        </p>
        <p>
          {ui("Owner classification ·")}{" "}
          {med.classification || ui("Unspecified")}
        </p>
        {med.description && <p>{med.description}</p>}
        <p className="text-secondary">
          {med.archivedAt ? ui("Archived") : ui("Active")} {ui("· Created")}{" "}
          {india.stamp(med.createdAt) ?? ui("No movements")} {ui("· Updated")}{" "}
          {india.stamp(med.updatedAt) ?? ui("No movements")}
        </p>
        <Uploads
          path={"medicines/" + med.id + "/media"}
          initial={med.files ?? []}
          name={med.name}
          readonly={!!med.archivedAt || !grants?.includes("manage")}
        />
        <div
          hidden={!grants?.includes("manage")}
          className="flex flex-wrap gap-2"
        >
          {!med.archivedAt && (
            <>
              <Button onClick={() => open({ kind: "medicine", med })}>
                {ui("Edit medicine")}
              </Button>
              {!med.linked && (
                <Button onClick={() => open({ kind: "attach", med })}>
                  {ui("Add to inventory")}
                </Button>
              )}
            </>
          )}
          {grants?.includes("manage") && (
            <Removal
              path={"medicines/" + med.id}
              linkedId={med.activeInventoryId}
              manageStock={manageStock}
              name={med.name}
              version={med.version}
              archived={!!med.archivedAt}
            />
          )}
        </div>
      </div>
    </Block>
  );
}
export function History({
  item,
  batch,
}: {
  item?: InventoryItem;
  batch?: StockBatch;
}) {
  const ui = useCopy();
  const india = useIndia();

  const [page, go] = useState(1),
    [type, filter] = useState("");
  const path =
    "inventory" +
    (item ? "/" + item.id : "") +
    "/movements?page=" +
    page +
    (batch ? "&batchId=" + batch.id : "") +
    (type ? "&type=" + type : "");
  const { value, pending } = useResource<StockPage<Movement>>(path);
  return (
    <Block
      title={batch ? ui("History · ") + batch.number : ui("Movement history")}
    >
      <label>
        {ui("Movement type")}
        <select
          className={control + " mb-4"}
          value={type}
          onChange={(e) => {
            filter(e.target.value);
            go(1);
          }}
        >
          <option value="">{ui("All movements")}</option>
          {moves.map((t) => (
            <option key={t} value={t}>
              {ui(t.replaceAll("_", " "))}
            </option>
          ))}
        </select>
      </label>
      {!value ? (
        pending
      ) : (
        <>
          {!value.items.length && (
            <p>{ui("No movements recorded for this selection.")}</p>
          )}
          {value.items.map((r) => (
            <article key={r.id} className="border-t py-4 grid gap-1">
              <h3 className="font-bold">
                {r.medicineName} · {ui(r.type.replaceAll("_", " "))}{" "}
                {r.batchNumber && ui(" · Batch ") + r.batchNumber}
              </h3>
              <p>
                {india.number(r.entered)} {r.unit} × {r.factor} ={" "}
                {india.number(r.quantity)} {r.baseUnit}
              </p>
              <p>
                {ui("On hand")} {india.number(r.previous)} →{" "}
                {india.number(r.resulting)} {ui("· Damaged")}{" "}
                {india.number(r.previousDamaged)} → {india.number(r.damaged)}{" "}
                {ui("· Quarantined")} {india.number(r.previousQuarantined)} →{" "}
                {india.number(r.quarantined)}
              </p>
              {r.batchId && (
                <p>
                  {ui("Batch on hand")} {r.batchBefore} → {r.batchAfter}{" "}
                  {ui("· Damaged")} {r.batchDamagedBefore} →{" "}
                  {r.batchDamagedAfter} {ui("· Quarantined")}{" "}
                  {r.batchQuarantinedBefore} → {r.batchQuarantinedAfter}
                </p>
              )}
              <p>{r.reason}</p>
              <small className="text-secondary">
                {india.stamp(r.createdAt) ?? ui("No movements")} {ui("· Actor")}{" "}
                {r.actorId} {ui("· Entry")} {r.id}
              </small>
            </article>
          ))}
          <Pager data={value} change={go} />
        </>
      )}
    </Block>
  );
}
function Actions({
  item,
  batch,
  open,
}: {
  item: InventoryItem;
  batch?: StockBatch;
  open: Open;
}) {
  const grants = useOwner().data.permissions;
  const ui = useCopy();

  if (item.availabilityOnly || !grants?.includes("adjust")) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {[
        ["STOCK_IN", "Add Stock"],
        ["STOCK_OUT", "Reduce stock"],
        ["ADJUSTMENT_IN", "Adjust or transfer"],
      ].map(([type, label]) => (
        <Button
          key={type}
          variant={type === "STOCK_IN" ? "default" : "ghost"}
          onClick={() => open({ kind: "move", item, batch, type })}
        >
          {ui(label)}
        </Button>
      ))}
    </div>
  );
}
function Batches({
  item,
  open,
  history,
}: {
  item: InventoryItem;
  open: Open;
  history: (batch: StockBatch) => void;
}) {
  const grants = useOwner().data.permissions;
  const ui = useCopy();
  const india = useIndia();

  const [page, go] = useState(1);
  const { value, pending } = useResource<StockPage<StockBatch>>(
    "inventory/" + item.id + "/batches?page=" + page,
  );
  return (
    <Block title={ui("Batches by expiry")}>
      <div className="grid gap-4">
        <p>
          {ui("First expiry, first out ·")}{" "}
          {item.fefo ?? ui("No eligible batch")} {ui("· Warning window")}{" "}
          {item.warningDays} {ui("days")}
        </p>
        {grants?.includes("manage") && !item.archivedAt && (
          <Button
            className="justify-self-start"
            onClick={() => open({ kind: "batch", item })}
          >
            {ui("Add batch")}
          </Button>
        )}
        {!value ? (
          pending
        ) : (
          <>
            {!value.items.length && (
              <p>{ui("Add a batch before recording opening stock.")}</p>
            )}
            {value.items.map((b) => (
              <Card key={b.id} className="p-4 grid gap-3">
                <h3 className="font-bold">
                  {b.number} · {ui(b.status)} {ui("· Expires")}{" "}
                  {india.day(b.expiry)}
                </h3>
                <p>
                  {india.number(b.available)} {ui("available /")}{" "}
                  {india.number(b.onHand)} {ui("on hand ·")}{" "}
                  {india.number(b.damaged)} {ui("damaged ·")}{" "}
                  {india.number(b.quarantined)} {ui("quarantined")}
                </p>
                <p className="text-secondary">
                  {ui("Received")} {india.day(b.received)} {ui("· Made")}{" "}
                  {india.day(b.manufactured) || "—"} {ui("· Supplier")}{" "}
                  {b.supplier || "—"} {ui("· MRP")} {india.currency(b.mrp)}{" "}
                  {ui("· Purchase")} {india.currency(b.purchase)}{" "}
                  {b.ptr != null && ui(" · PTR ") + india.currency(b.ptr)}{" "}
                  {b.ptc != null && ui(" · PTC ") + india.currency(b.ptc)}
                </p>
                {!item.archivedAt && <Actions {...{ item, batch: b, open }} />}
                <div className="flex flex-wrap">
                  {grants?.includes("manage") && !item.archivedAt && (
                    <Button
                      variant="ghost"
                      onClick={() => open({ kind: "batch", item, batch: b })}
                    >
                      {ui("Edit batch")}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => history(b)}>
                    {ui("Batch history")}
                  </Button>
                </div>
              </Card>
            ))}
            <Pager data={value} change={go} />
          </>
        )}
      </div>
    </Block>
  );
}
export function Details({
  id,
  open,
  focusStockOnOpen,
}: {
  id: string;
  open: Open;
  focusStockOnOpen?: boolean;
}) {
  const grants = useOwner().data.permissions;
  const ui = useCopy();
  const india = useIndia();

  const { value: item, pending } = useResource<InventoryItem>(
    "inventory/" + id,
  );
  const [batch, select] = useState<StockBatch>();
  const stock = useRef<HTMLDivElement>(null);
  function focusStock() {
    stock.current?.focus({ preventScroll: true });
    stock.current?.scrollIntoView({ block: "center" });
  }
  useEffect(() => {
    if (focusStockOnOpen && item?.id) focusStock();
  }, [item?.id, focusStockOnOpen]);
  if (!item) return pending;
  const m = item.medicine;
  if (batch)
    return (
      <>
        <Button
          variant="ghost"
          className="justify-self-start"
          onClick={() => select(undefined)}
        >
          {ui("Back to batches")}
        </Button>
        <History item={item} batch={batch} />
      </>
    );
  return (
    <>
      <Block title={m.name}>
        <div className="grid gap-3 justify-items-start">
          <Status item={item} />
          <p>
            {m.generic} · {m.manufacturer} · {pack(m)}
          </p>
          {item.availabilityOnly ? (
            <p>
              {ui("Availability only")} ·{" "}
              {item.visible ? ui("Public") : ui("Hidden")}
            </p>
          ) : (
            <>
              <p className="text-lg font-bold">
                {india.number(item.available)} {ui("available /")}{" "}
                {india.number(item.onHand)} {ui("on hand")}
              </p>
              <p>
                {india.number(item.damaged)} {ui("damaged ·")}{" "}
                {india.number(item.quarantined)} {ui("quarantined ·")}{" "}
                {item.soon} {ui("expiring batches ·")} {item.expired}{" "}
                {ui("expired batches")}
              </p>
              <p>
                {ui("Low at")} {india.number(item.threshold)} ·{" "}
                {item.location || ui("Location unset")} ·{" "}
                {item.visible ? ui("Public") : ui("Hidden")} ·{" "}
                {item.tracked ? ui("By batch") : ui("Untracked")}
              </p>
            </>
          )}
          <p>
            {ui("MRP")} {india.currency(item.mrp)} {ui("· Purchase")}{" "}
            {india.currency(item.purchase)} {ui("· Hospital")}{" "}
            {india.currency(item.hospital)}{" "}
            {item.ptr != null && ui(" · PTR ") + india.currency(item.ptr)}{" "}
            {item.ptc != null && ui(" · PTC ") + india.currency(item.ptc)}
          </p>
          <p>
            {ui("Stock updated ·")}{" "}
            {india.stamp(item.lastStockUpdatedAt) ?? ui("No movements")}
          </p>
          <div
            ref={item.tracked ? undefined : stock}
            tabIndex={-1}
            className="scroll-mt-28"
            role="group"
            aria-label={ui("Manage stock")}
          >
            {!item.archivedAt && !item.tracked && (
              <Actions item={item} open={open} />
            )}
          </div>
          <div className="flex flex-wrap">
            {grants?.includes("manage") && !item.archivedAt && (
              <Button
                variant="ghost"
                onClick={() => open({ kind: "settings", item })}
              >
                {ui("Stock and website settings")}
              </Button>
            )}
            {grants?.includes("manage") && (
              <Removal
                path={"inventory/" + item.id}
                item={item}
                manageStock={() => {
                  focusStock();
                  window.dispatchEvent(
                    new CustomEvent("record-change", { detail: "inventory" }),
                  );
                }}
                name={item.medicine.name}
                version={item.version}
                archived={!!item.archivedAt}
              />
            )}
          </div>
        </div>
      </Block>
      {item.tracked && (
        <div
          ref={stock}
          tabIndex={-1}
          className="scroll-mt-28"
          role="group"
          aria-label={ui("Manage stock")}
        >
          <Batches item={item} open={open} history={select} />
        </div>
      )}
      <History item={item} />
    </>
  );
}
