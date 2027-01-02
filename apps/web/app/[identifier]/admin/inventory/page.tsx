"use client";
import { AnimatedButton, useActionGroup } from "@/app/action-motion";
import { Removal } from "../removal";

import { confirmAction } from "@/app/confirmation";
import { message } from "../controls";
import { useSearchParams } from "next/navigation";
import { CurtainLink as Link, swashTab } from "@/app/transitions";
import { useCopy, useIndia } from "@/i18n/copy";

import { useEffect, useState } from "react";
import { Button, Card } from "@pharmora/ui";
import { ArrowLeft, Plus, Search, PackagePlus } from "lucide-react";
import type { Medicine, InventoryItem, StockPage } from "@pharmora/types";
import {
  Title,
  control,
  useOwner,
  useResource,
  refreshDashboard,
  notifyMedia,
} from "../controls";
import { Pending } from "./pending";
import type { Vault } from "@/pwa/drafts";
import { Editor, forms, type Edit, type Open } from "./editor";
import {
  Details,
  History,
  ProductDetails,
  pack,
  Status,
  Pager,
} from "./details";

type Tab = "Inventory" | "Catalogue" | "History";
type Focus = { kind: "inventory" | "medicines"; id: string; stock?: boolean };
const defaults = {
  category: "",
  warningDays: "",
  limit: 15,
  q: "",
  sort: "name",
  filter: "",
  form: "",
  archived: "false",
  page: 1,
};
function MedicineView({
  id,
  open,
  manageStock,
}: {
  id: string;
  open: Open;
  manageStock: (id: string) => void;
}) {
  const { value, pending } = useResource<Medicine>("medicines/" + id);
  return value ? (
    <ProductDetails med={value} open={open} manageStock={manageStock} />
  ) : (
    pending
  );
}
function Results({
  catalogue,
  params,
  open,
  select,
  change,
}: {
  catalogue: boolean;
  params: typeof defaults;
  open: Open;
  select: (focus: Focus) => void;
  change: (n: number) => void;
}) {
  const ui = useCopy();
  const india = useIndia();

  const { data, request } = useOwner();
  const [changing, lock] = useState(false),
    [feedback, say] = useState("");
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== "") search.set(k, String(v));
  const { value, pending, reload } = useResource<
    StockPage<Medicine | InventoryItem>
  >((catalogue ? "medicines" : "inventory") + "?" + search);
  const action = useActionGroup();
  async function confirmListings(items: InventoryItem[], available?: boolean) {
    if (changing) return;
    lock(true);
    say("");
    try {
      if (
        available === undefined &&
        !(await confirmAction(
          ui("Confirm unchanged availability on this page?") +
            " (" +
            items.length +
            ")",
          { label: ui("Confirm") },
        ))
      )
        return;
      action.begin(
        available === undefined ? "all" : items[0].id + String(available),
      );
      await request("inventory/availability", "POST", {
        rows: items.map((item) => ({
          id: item.id,
          version: item.version,
          available: available ?? item.listedAvailable,
        })),
      });
      say(ui("Saved"));
      await action.complete();
      notifyMedia(data.pharmacy.adminCode);
      refreshDashboard();
      reload();
    } catch (e) {
      say(message(e));
    } finally {
      action.end();
      lock(false);
    }
  }
  async function visibility(item: InventoryItem) {
    if (changing) return;
    lock(true);
    say("");
    try {
      if (
        !item.visible &&
        !(await confirmAction(
          item.medicine.name +
            " · " +
            ui(
              "Show medicine details and availability publicly? Exact quantities and costs stay private.",
            ),
          { label: ui("Show on website") },
        ))
      )
        return;
      action.begin("visibility" + item.id);
      await request("website/medicines", "PATCH", {
        visible: !item.visible,
        rows: [{ id: item.id, version: item.version }],
      });
      say(ui("Display preferences saved."));
      await action.complete();
      notifyMedia(data.pharmacy.adminCode);
      refreshDashboard();
      reload();
    } catch (e) {
      say(message(e));
    } finally {
      action.end();
      lock(false);
    }
  }
  if (!value) return pending;
  const listings = value.items.filter(
    (item): item is InventoryItem =>
      "medicine" in item &&
      !!item.availabilityOnly &&
      !item.archivedAt &&
      typeof item.listedAvailable === "boolean",
  );
  if (!value.items.length)
    return (
      <Card className="p-6 text-center">
        <p className="font-semibold">
          {ui("No matching")}{" "}
          {catalogue ? ui("medicines") : ui("inventory items")}
        </p>
        <p className="mt-2 text-secondary">
          {ui("Check your filters or add a medicine to the catalogue first.")}
        </p>
      </Card>
    );
  return (
    <>
      {!!listings.length && data.permissions?.includes("adjust") && (
        <AnimatedButton
          {...action.props("all")}
          disabled={changing || listings.length > 50}
          onClick={() => void confirmListings(listings)}
        >
          {ui("Confirm unchanged availability on this page?")} (
          {listings.length})
        </AnimatedButton>
      )}
      {feedback && (
        <p
          className={feedback === ui("Saved") ? "listing-saved" : ""}
          role="status"
        >
          {feedback}
        </p>
      )}
      <div className="min-w-0">
        <table
          aria-label={ui(catalogue ? "Catalogue" : "Inventory")}
          className="w-full text-left block xl:table xl:table-fixed"
        >
          <thead className="hidden xl:table-header-group text-secondary">
            <tr>
              <th className="p-3">{ui("Medicine")}</th>
              <th>{ui("Pack & units")}</th>
              {!catalogue && (
                <>
                  <th>{ui("Stock")}</th>
                  <th>{ui("Batches & holds")}</th>
                </>
              )}
              <th>{ui("Updated")}</th>
              <th>{ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="grid gap-3 xl:table-row-group">
            {value.items.map((row) => {
              const item = "medicine" in row ? row : null;
              const m = "medicine" in row ? row.medicine : row;
              const view = () =>
                select({ kind: item ? "inventory" : "medicines", id: row.id });
              return (
                <tr
                  key={row.id}
                  data-record={(item ? "inventory/" : "medicines/") + row.id}
                  data-order=""
                  data-flip-id={"inventory-" + row.id}
                  className="grid gap-2 bg-card border rounded-2xl p-4 xl:table-row xl:border-x-0 xl:rounded-none [&_td]:align-top xl:[&_td]:p-3"
                >
                  <td>
                    <h3 className="font-bold text-base">{m.name}</h3>
                    <p>
                      {m.generic} · {m.form}
                    </p>
                    <p className="whitespace-pre-line text-secondary">
                      {m.composition}
                    </p>
                    <p>{m.manufacturer}</p>
                  </td>
                  <td>
                    {pack(m)}
                    <p className="text-secondary">{m.sku}</p>
                  </td>
                  {item && (
                    <>
                      <td>
                        <Status key={item.confirmedAt} item={item} />
                        {item.availabilityOnly ? (
                          <p>
                            {item.confirmedAt
                              ? india.stamp(item.confirmedAt)
                              : ui("Not recently confirmed")}
                          </p>
                        ) : (
                          <>
                            <p className="font-bold my-1">
                              {india.number(item.available)} {ui("available")}
                            </p>
                            <p>
                              {india.number(item.onHand)} {ui("on hand")}
                            </p>
                          </>
                        )}
                        <p>{item.visible ? ui("Public") : ui("Hidden")}</p>
                      </td>
                      <td>
                        {item.availabilityOnly ? (
                          ui("Availability only")
                        ) : (
                          <>
                            {" "}
                            {item.tracked ? (
                              <>
                                <p>
                                  {item.soon} {ui("expiring ·")} {item.expired}{" "}
                                  {ui("expired")}
                                </p>
                                {item.fefo && (
                                  <p>
                                    {ui("FEFO ·")} {item.fefo}
                                  </p>
                                )}
                              </>
                            ) : (
                              <p>{ui("Untracked")}</p>
                            )}
                            <p>
                              {india.number(item.damaged)} {ui("damaged ·")}{" "}
                              {india.number(item.quarantined)}{" "}
                              {ui("quarantined")}
                            </p>
                          </>
                        )}
                      </td>
                    </>
                  )}
                  <td className="text-secondary">
                    {india.stamp(row.updatedAt) ?? ui("No movements")}
                    {catalogue && (
                      <p>
                        {row.archivedAt
                          ? ui("Archived")
                          : m.linked
                            ? ui("Linked")
                            : ui("Active")}
                      </p>
                    )}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1">
                      <Button variant="ghost" onClick={view}>
                        {ui("Details")}
                      </Button>
                      {item &&
                        !item.archivedAt &&
                        data.role === "PHARMACY_OWNER" && (
                          <AnimatedButton
                            {...action.props("visibility" + item.id)}
                            variant="ghost"
                            disabled={changing}
                            onClick={() => void visibility(item)}
                          >
                            {ui(
                              item.visible
                                ? "Hide from website"
                                : "Show on website",
                            )}
                          </AnimatedButton>
                        )}
                      {data.permissions?.includes("manage") && (
                        <Removal
                          path={(item ? "inventory/" : "medicines/") + row.id}
                          name={m.name}
                          item={item ?? undefined}
                          linkedId={m.activeInventoryId}
                          manageStock={(id) =>
                            select({ kind: "inventory", id, stock: true })
                          }
                          version={row.version}
                          archived={!!row.archivedAt}
                        />
                      )}
                      {row.archivedAt ||
                      !data.permissions?.includes(
                        item ? "adjust" : "manage",
                      ) ? null : item?.availabilityOnly ? (
                        <div className="grid gap-1">
                          {[true, false].map((v) => (
                            <AnimatedButton
                              {...action.props(item.id + String(v))}
                              key={String(v)}
                              disabled={changing}
                              variant="ghost"
                              onClick={() => void confirmListings([item], v)}
                            >
                              {ui(v ? "Available" : "Unavailable")}
                            </AnimatedButton>
                          ))}
                        </div>
                      ) : item ? (
                        <>
                          <Button
                            className="px-3"
                            onClick={() =>
                              item.tracked
                                ? view()
                                : open({ kind: "move", item, type: "STOCK_IN" })
                            }
                          >
                            {ui("Add Stock")}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              item.tracked
                                ? view()
                                : open({
                                    kind: "move",
                                    item,
                                    type: "STOCK_OUT",
                                  })
                            }
                          >
                            {ui("Reduce stock")}
                          </Button>
                        </>
                      ) : !m.linked ? (
                        <Button
                          className="px-3"
                          onClick={() => open({ kind: "attach", med: m })}
                        >
                          {ui("Add to inventory")}
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={() => open({ kind: "medicine", med: m })}
                        >
                          {ui("Edit")}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager data={value} change={change} />
    </>
  );
}
export default function Inventory() {
  const q = useSearchParams();
  return <InventoryView key={q.toString()} />;
}
function InventoryView() {
  const ui = useCopy();

  const { data, base } = useOwner();
  const s = data.metrics.inventory;
  const manage = data.permissions?.includes("manage"),
    adjust = data.permissions?.includes("adjust");
  const options = {
    ...defaults,
    sort: data.inventoryDefaults?.sort ?? "name",
    limit: data.inventoryDefaults?.limit ?? 15,
  };
  const [vault, enable] = useState<Vault>(),
    [count, changed] = useState(0);
  const q = useSearchParams(),
    filter = q.get("filter") ?? "";
  const [tab, setTab] = useState<Tab>(
      q.get("kind") === "medicines" ? "Catalogue" : "Inventory",
    ),
    [focus, select] = useState<Focus | undefined>(() => {
      const id = q.get("record"),
        kind = q.get("kind");
      return id &&
        /^[a-f0-9]{24}$/.test(id) &&
        (kind === "inventory" || kind === "medicines")
        ? { kind, id, stock: q.get("stock") === "manage" }
        : undefined;
    }),
    [edit, open] = useState<Edit | undefined>(() =>
      q.get("add") === "1" && manage ? { kind: "medicine" } : undefined,
    ),
    [params, set] = useState(() => ({
      ...options,
      q: q.get("q") ?? "",
      filter: [
        "IN_STOCK",
        "LOW_STOCK",
        "OUT_OF_STOCK",
        "REPORTED_AVAILABLE",
        "REPORTED_UNAVAILABLE",
        "NOT_RECENTLY_CONFIRMED",
        "expired",
        "soon",
        "visible",
        "hidden",
      ].includes(filter)
        ? filter
        : "",
      archived: q.get("archived") === "true" ? "true" : "false",
      category: q.get("category") ?? "",
      warningDays: q.get("warningDays") ?? "",
    }));
  const [search, type] = useState(q.get("q") ?? ""),
    [notice, tell] = useState(
      q.get("stock") === "add"
        ? "Choose Add Stock on an item, then select a batch if tracked."
        : "",
    ),
    [revision, reload] = useState(0);
  useEffect(() => {
    const id = setTimeout(
      () =>
        set((prev) =>
          prev.q === search.trim()
            ? prev
            : { ...prev, page: 1, q: search.trim() },
        ),
      300,
    );
    return () => clearTimeout(id);
  }, [search]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => tell(""), 4500);
    return () => clearTimeout(id);
  }, [notice]);
  function navigate(t: Tab, filter = "") {
    setTab(t);
    select(undefined);
    type("");
    set({ ...options, filter });
  }
  function change(k: keyof typeof defaults, v: string) {
    set({ ...params, page: 1, [k]: v });
  }
  function saved(id: string, next?: Edit, partial = false) {
    notifyMedia(data.pharmacy.adminCode);
    open(next);
    reload((n) => n + 1);
    refreshDashboard();
    if (edit?.kind === "medicine") {
      if (!edit.med) navigate("Catalogue");
      select({ kind: "medicines", id });
    }
    if (edit?.kind === "attach") {
      navigate("Inventory");
      select({ kind: "inventory", id });
    }
    if (edit?.kind === "state") {
      select(undefined);
      set({ ...params, page: 1 });
    }
    tell(
      partial
        ? "Saved. Open the record to continue adding stock."
        : edit?.kind === "move"
          ? "Movement recorded."
          : edit?.kind === "state"
            ? "Record status updated."
            : "Changes saved.",
    );
  }
  const metrics = [
    ["Active medicines", s.count, ""],
    ["In stock", s.inStock, "IN_STOCK"],
    ["Low stock", s.low, "LOW_STOCK"],
    ["Out of stock", s.out, "OUT_OF_STOCK"],
    ["Expiring batches", s.soon, "soon"],
    ["Expired batches", s.expired, "expired"],
  ] as const;
  const catalogue = tab === "Catalogue";
  return (
    <div className="stock-workspace grid min-w-0 gap-5 wrap-anywhere">
      <Title
        title={ui(
          tab === "Catalogue" ? "My Medicines" : "Inventory Management",
        )}
        subtitle={ui("Manage your catalogue, stock and batch expiry.")}
      >
        <div className="flex gap-2 flex-wrap">
          <Button
            disabled={!adjust}
            variant="ghost"
            onClick={() => {
              navigate("Inventory");
              tell(
                "Choose Add Stock on an item, then select a batch if tracked.",
              );
              requestAnimationFrame(() =>
                document.getElementById("stock-search")?.focus(),
              );
            }}
          >
            <PackagePlus size={18} />
            {ui("Add Stock")}
          </Button>
          {data.role === "PHARMACY_OWNER" && (
            <Link
              data-liquid="subtle"
              className="wave-outline inline-flex items-center min-h-11 px-3 underline"
              href={base + "/imports"}
            >
              {ui("Import medicines")}
            </Link>
          )}
          <Button
            data-liquid="subtle"
            disabled={!manage}
            onClick={() => open({ kind: "medicine" })}
          >
            <Plus size={18} />
            {ui("Add Medicine")}
          </Button>
        </div>
      </Title>
      <Pending
        {...{ vault, enable, count, changed }}
        applied={() => {
          reload((n) => n + 1);
          refreshDashboard();
          tell("Movement recorded.");
        }}
      />
      {notice && (
        <p
          role="status"
          className="fixed z-50 bottom-5 right-4 left-4 sm:left-auto p-4 shadow-lg border rounded-xl bg-card font-semibold"
        >
          {ui(notice)}
        </p>
      )}
      {focus ? (
        <>
          <Button
            variant="ghost"
            className="justify-self-start"
            onClick={() => select(undefined)}
          >
            <ArrowLeft size={16} />
            {ui("Back to")} {ui(tab)}
          </Button>
          {focus.kind === "inventory" ? (
            <Details
              focusStockOnOpen={focus.stock}
              key={revision}
              id={focus.id}
              open={open}
            />
          ) : (
            <MedicineView
              key={revision}
              id={focus.id}
              open={open}
              manageStock={(id) =>
                select({ kind: "inventory", id, stock: true })
              }
            />
          )}
        </>
      ) : (
        <>
          <div className="metrics grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6 gap-3">
            {metrics.map(([label, n, f]) => (
              <button
                key={label}
                onClick={() => navigate("Inventory", f)}
                className={
                  "rounded-2xl border p-4 bg-card text-left hover:border-primary " +
                  (tab === "Inventory" &&
                  params.filter === f &&
                  params.archived === "false"
                    ? "ring-2 ring-primary"
                    : "")
                }
              >
                <span className="text-xs font-semibold text-secondary">
                  {ui(label)}
                </span>
                <strong className="block mt-2 text-2xl">{n}</strong>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {(["Inventory", "Catalogue", "History"] as const).map((t) => (
              <Button
                key={t}
                variant={t === tab ? "default" : "ghost"}
                data-subnav=""
                aria-pressed={t === tab}
                onClick={(e) => {
                  if (tab !== t)
                    swashTab(e.currentTarget, "inventory:" + t, () =>
                      navigate(t),
                    );
                }}
              >
                {ui(t)}
              </Button>
            ))}
          </div>
          {tab === "History" ? (
            <History />
          ) : (
            <>
              <Card className="filters p-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 items-end">
                {params.warningDays && (
                  <button onClick={() => change("warningDays", "")}>
                    {ui("Expiry warning in days")} · {params.warningDays} ×
                  </button>
                )}
                {params.category && (
                  <button onClick={() => change("category", "")}>
                    {params.category} ×
                  </button>
                )}
                <label className="min-w-0 sm:col-span-2">
                  <span className="flex items-center gap-2">
                    <Search size={16} />
                    {ui("Search medicines")}
                  </span>
                  <input
                    id="stock-search"
                    autoFocus={
                      q.get("stock") === "add" || q.get("focus") === "1"
                    }
                    autoComplete="off"
                    type="search"
                    className={control}
                    maxLength={80}
                    placeholder={ui("Brand, ingredient, maker or ID")}
                    value={search}
                    onChange={(e) => type(e.target.value)}
                  />
                </label>
                <label>
                  {ui("Records")}
                  <select
                    className={control}
                    value={params.archived}
                    onChange={(e) =>
                      set({
                        ...params,
                        page: 1,
                        filter: "",
                        archived: e.target.value,
                      })
                    }
                  >
                    <option value="false">{ui("Active")}</option>
                    <option value="true">{ui("Archived")}</option>
                  </select>
                </label>
                <label>
                  {ui("Sort")}
                  <select
                    className={control}
                    value={params.sort}
                    onChange={(e) => change("sort", e.target.value)}
                  >
                    <option value="name">{ui("Brand A–Z")}</option>
                    <option value="recent">{ui("Recently updated")}</option>
                    {!catalogue && (
                      <option value="available">
                        {ui("Available · lowest first")}
                      </option>
                    )}
                  </select>
                </label>
                <label>
                  {ui("Dosage form")}
                  <select
                    className={control}
                    value={params.form}
                    onChange={(e) => change("form", e.target.value)}
                  >
                    <option value="">{ui("All forms")}</option>
                    {forms.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>
                {!catalogue && params.archived === "false" && (
                  <label>
                    {ui("Stock filter")}
                    <select
                      className={control}
                      value={params.filter}
                      onChange={(e) => change("filter", e.target.value)}
                    >
                      <option value="">{ui("All stock")}</option>
                      {[
                        "REPORTED_AVAILABLE",
                        "REPORTED_UNAVAILABLE",
                        "NOT_RECENTLY_CONFIRMED",
                        ...metrics.slice(1).map((x) => x[2]),
                        "damaged",
                        "quarantined",
                        "visible",
                        "hidden",
                        "tracked",
                      ].map((v) => (
                        <option key={v} value={v}>
                          {ui(v.replaceAll("_", " "))}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <Button variant="ghost" onClick={() => navigate(tab)}>
                  {ui("Clear filters")}
                </Button>
                {!catalogue && (
                  <Button variant="ghost" onClick={() => navigate("Catalogue")}>
                    <PackagePlus size={18} />
                    {ui("Link medicine")}
                  </Button>
                )}
              </Card>
              <Results
                key={revision}
                {...{ catalogue, params, open, select }}
                change={(page) => set({ ...params, page })}
              />
            </>
          )}
        </>
      )}
      {edit && (edit.kind === "move" ? adjust : manage) && (
        <Editor
          key={edit.kind}
          vault={vault}
          queued={() => {
            changed((n) => n + 1);
            open(undefined);
            tell("Local draft only");
          }}
          edit={edit}
          saved={saved}
          close={() => open(undefined)}
        />
      )}
    </div>
  );
}
