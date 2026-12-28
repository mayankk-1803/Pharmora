"use client";
import { useState } from "react";
import { Button, Card } from "@pharmora/ui";
import type {
  InventoryItem,
  Medicine,
  Movement,
  StockPage,
  StockBatch,
} from "@pharmora/types";
import { Block, control, useResource } from "../controls";
import { Uploads } from "../uploads";
import { moves, type Open } from "./editor";
export const when = (value?: string) =>
  value
    ? new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) +
      " IST"
    : "No movements";
const price = (n: number | null) =>
  n == null ? "—" : "₹" + (n / 100).toFixed(2);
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
  const { page, total, limit } = data;
  return (
    <nav
      aria-label="Results pages"
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <Button
        variant="ghost"
        disabled={page === 1}
        onClick={() => change(page - 1)}
      >
        Previous
      </Button>
      <span>
        {total} results · Page {page} of {Math.max(1, Math.ceil(total / limit))}
      </span>
      <Button
        variant="ghost"
        disabled={page * limit >= total}
        onClick={() => change(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
export function Status({ item }: { item: InventoryItem }) {
  return (
    <span
      className={
        "inline-block rounded-lg px-2 py-1 font-semibold text-xs " +
        (item.status === "IN_STOCK"
          ? "bg-emerald-100 text-emerald-900"
          : item.status === "LOW_STOCK"
            ? "bg-amber-100 text-amber-900"
            : "bg-muted text-foreground")
      }
    >
      {item.status.replaceAll("_", " ")}
    </span>
  );
}
export function ProductDetails({ med, open }: { med: Medicine; open: Open }) {
  return (
    <Block title={med.name}>
      <div className="grid gap-4">
        <p>
          {med.generic} · {med.form} · {med.category}
        </p>
        <p className="whitespace-pre-line">{med.composition}</p>
        {med.brand && <p>Brand · {med.brand}</p>}
        <p>{pack(med)}</p>
        <p>
          Made by {med.manufacturer}{" "}
          {med.marketer && " · Marketed by " + med.marketer}
        </p>
        <p>
          Barcode {med.barcode || "—"} · SKU {med.sku || "—"} · Product ID{" "}
          {med.productId || "—"}
        </p>
        <p>Owner classification · {med.classification || "Unspecified"}</p>
        {med.description && <p>{med.description}</p>}
        <p className="text-secondary">
          {med.archivedAt ? "Archived" : "Active"} · Created{" "}
          {when(med.createdAt)} · Updated {when(med.updatedAt)}
        </p>
        <Uploads
          path={"medicines/" + med.id + "/media"}
          initial={med.files ?? []}
          name={med.name}
          readonly={!!med.archivedAt}
        />
        <div className="flex flex-wrap gap-2">
          {!med.archivedAt && (
            <>
              <Button onClick={() => open({ kind: "medicine", med })}>
                Edit medicine
              </Button>
              {!med.linked && (
                <Button onClick={() => open({ kind: "attach", med })}>
                  Add to inventory
                </Button>
              )}
            </>
          )}
          <Button
            variant="ghost"
            onClick={() => open({ kind: "state", row: med })}
          >
            {med.archivedAt ? "Restore" : "Archive"}
          </Button>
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
    <Block title={batch ? "History · " + batch.number : "Movement history"}>
      <label>
        Movement type
        <select
          className={control + " mb-4"}
          value={type}
          onChange={(e) => {
            filter(e.target.value);
            go(1);
          }}
        >
          <option value="">All movements</option>
          {moves.map((t) => (
            <option key={t} value={t}>
              {t.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>
      {!value ? (
        pending
      ) : (
        <>
          {!value.items.length && (
            <p>No movements recorded for this selection.</p>
          )}
          {value.items.map((r) => (
            <article key={r.id} className="border-t py-4 grid gap-1">
              <h3 className="font-bold">
                {r.medicineName} · {r.type.replaceAll("_", " ")}{" "}
                {r.batchNumber && " · Batch " + r.batchNumber}
              </h3>
              <p>
                {r.entered} {r.unit} × {r.factor} = {r.quantity} {r.baseUnit}
              </p>
              <p>
                On hand {r.previous} → {r.resulting} · Damaged{" "}
                {r.previousDamaged} → {r.damaged} · Quarantined{" "}
                {r.previousQuarantined} → {r.quarantined}
              </p>
              {r.batchId && (
                <p>
                  Batch on hand {r.batchBefore} → {r.batchAfter} · Damaged{" "}
                  {r.batchDamagedBefore} → {r.batchDamagedAfter} · Quarantined{" "}
                  {r.batchQuarantinedBefore} → {r.batchQuarantinedAfter}
                </p>
              )}
              <p>{r.reason}</p>
              <small className="text-secondary">
                {when(r.createdAt)} · Actor {r.actorId} · Entry {r.id}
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
  return (
    <div className="flex flex-wrap gap-1">
      {[
        ["STOCK_IN", "Add Stock"],
        ["STOCK_OUT", "Deduct stock"],
        ["ADJUSTMENT_IN", "Adjust or transfer"],
      ].map(([type, label]) => (
        <Button
          key={type}
          variant={type === "STOCK_IN" ? "default" : "ghost"}
          onClick={() => open({ kind: "move", item, batch, type })}
        >
          {label}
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
  const [page, go] = useState(1);
  const { value, pending } = useResource<StockPage<StockBatch>>(
    "inventory/" + item.id + "/batches?page=" + page,
  );
  return (
    <Block title="Batches by expiry">
      <div className="grid gap-4">
        <p>
          First expiry, first out · {item.fefo ?? "No eligible batch"} · Warning
          window {item.warningDays} days
        </p>
        {!item.archivedAt && (
          <Button
            className="justify-self-start"
            onClick={() => open({ kind: "batch", item })}
          >
            Add batch
          </Button>
        )}
        {!value ? (
          pending
        ) : (
          <>
            {!value.items.length && (
              <p>Add a batch before recording opening stock.</p>
            )}
            {value.items.map((b) => (
              <Card key={b.id} className="p-4 grid gap-3">
                <h3 className="font-bold">
                  {b.number} · {b.status} · Expires {b.expiry}
                </h3>
                <p>
                  {b.available} available / {b.onHand} on hand · {b.damaged}{" "}
                  damaged · {b.quarantined} quarantined
                </p>
                <p className="text-secondary">
                  Received {b.received} · Made {b.manufactured || "—"} ·
                  Supplier {b.supplier || "—"} · MRP {price(b.mrp)} · Purchase{" "}
                  {price(b.purchase)}{" "}
                  {b.ptr != null && " · PTR " + price(b.ptr)}{" "}
                  {b.ptc != null && " · PTC " + price(b.ptc)}
                </p>
                {!item.archivedAt && <Actions {...{ item, batch: b, open }} />}
                <div className="flex flex-wrap">
                  {!item.archivedAt && (
                    <Button
                      variant="ghost"
                      onClick={() => open({ kind: "batch", item, batch: b })}
                    >
                      Edit batch
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => history(b)}>
                    Batch history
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
export function Details({ id, open }: { id: string; open: Open }) {
  const { value: item, pending } = useResource<InventoryItem>(
    "inventory/" + id,
  );
  const [batch, select] = useState<StockBatch>();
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
          Back to batches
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
          <p className="text-lg font-bold">
            {item.available} available / {item.onHand} on hand
          </p>
          <p>
            {item.damaged} damaged · {item.quarantined} quarantined ·{" "}
            {item.soon} expiring batches · {item.expired} expired batches
          </p>
          <p>
            Low at {item.threshold} · {item.location || "Location unset"} ·{" "}
            {item.visible ? "Show future availability" : "Hidden"} ·{" "}
            {item.tracked ? "By batch" : "Untracked"}
          </p>
          <p>
            MRP {price(item.mrp)} · Purchase {price(item.purchase)} · Hospital{" "}
            {price(item.hospital)}{" "}
            {item.ptr != null && " · PTR " + price(item.ptr)}{" "}
            {item.ptc != null && " · PTC " + price(item.ptc)}
          </p>
          <p>Stock updated · {when(item.lastStockUpdatedAt)}</p>
          {!item.archivedAt && !item.tracked && (
            <Actions item={item} open={open} />
          )}
          <div className="flex flex-wrap">
            {!item.archivedAt && (
              <Button
                variant="ghost"
                onClick={() => open({ kind: "settings", item })}
              >
                Edit settings
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => open({ kind: "state", row: item })}
            >
              {item.archivedAt ? "Restore" : "Archive"}
            </Button>
          </div>
        </div>
      </Block>
      {item.tracked && <Batches item={item} open={open} history={select} />}
      <History item={item} />
    </>
  );
}
