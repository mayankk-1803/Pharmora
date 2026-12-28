"use client";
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
} from "../controls";
import { Editor, forms, type Edit, type Open } from "./editor";
import {
  Details,
  History,
  ProductDetails,
  pack,
  when,
  Status,
  Pager,
} from "./details";

type Tab = "Inventory" | "Catalogue" | "History";
type Focus = { kind: "inventory" | "medicines"; id: string };
const defaults = {
  q: "",
  sort: "name",
  filter: "",
  form: "",
  archived: "false",
  page: 1,
};
function MedicineView({ id, open }: { id: string; open: Open }) {
  const { value, pending } = useResource<Medicine>("medicines/" + id);
  return value ? <ProductDetails med={value} open={open} /> : pending;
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
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== "") search.set(k, String(v));
  const { value, pending } = useResource<StockPage<Medicine | InventoryItem>>(
    (catalogue ? "medicines" : "inventory") + "?" + search,
  );
  if (!value) return pending;
  if (!value.items.length)
    return (
      <Card className="p-6 text-center">
        <p className="font-semibold">
          No matching {catalogue ? "medicines" : "inventory items"}
        </p>
        <p className="mt-2 text-secondary">
          Check your filters or add a medicine to the catalogue first.
        </p>
      </Card>
    );
  return (
    <>
      <div className="min-w-0">
        <table className="w-full text-left block xl:table xl:table-fixed">
          <thead className="hidden xl:table-header-group text-secondary">
            <tr>
              <th className="p-3">Medicine</th>
              <th>Pack &amp; units</th>
              {!catalogue && (
                <>
                  <th>Stock</th>
                  <th>Batches &amp; holds</th>
                </>
              )}
              <th>Updated</th>
              <th>Actions</th>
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
                        <Status item={item} />
                        <p className="font-bold my-1">
                          {item.available} available
                        </p>
                        <p>{item.onHand} on hand</p>
                        <p>{item.visible ? "Show on future site" : "Hidden"}</p>
                      </td>
                      <td>
                        {item.tracked ? (
                          <>
                            <p>
                              {item.soon} expiring · {item.expired} expired
                            </p>
                            {item.fefo && <p>FEFO · {item.fefo}</p>}
                          </>
                        ) : (
                          <p>Untracked</p>
                        )}
                        <p>
                          {item.damaged} damaged · {item.quarantined}{" "}
                          quarantined
                        </p>
                      </td>
                    </>
                  )}
                  <td className="text-secondary">
                    {when(row.updatedAt)}
                    {catalogue && (
                      <p>
                        {row.archivedAt
                          ? "Archived"
                          : m.linked
                            ? "Linked"
                            : "Active"}
                      </p>
                    )}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1">
                      <Button variant="ghost" onClick={view}>
                        Details
                      </Button>
                      {row.archivedAt ? (
                        <Button onClick={() => open({ kind: "state", row })}>
                          Restore
                        </Button>
                      ) : item ? (
                        <Button
                          className="px-3"
                          onClick={() =>
                            item.tracked
                              ? view()
                              : open({ kind: "move", item, type: "STOCK_IN" })
                          }
                        >
                          Add Stock
                        </Button>
                      ) : !m.linked ? (
                        <Button
                          className="px-3"
                          onClick={() => open({ kind: "attach", med: m })}
                        >
                          Add to inventory
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={() => open({ kind: "medicine", med: m })}
                        >
                          Edit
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
  const { data } = useOwner();
  const s = data.metrics.inventory;
  const [tab, setTab] = useState<Tab>("Inventory"),
    [focus, select] = useState<Focus>(),
    [edit, open] = useState<Edit>(),
    [params, set] = useState(defaults);
  const [search, type] = useState(""),
    [notice, tell] = useState(""),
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
    set({ ...defaults, filter });
  }
  function change(k: keyof typeof defaults, v: string) {
    set({ ...params, page: 1, [k]: v });
  }
  function saved(id: string) {
    open(undefined);
    reload((n) => n + 1);
    refreshDashboard();
    if (edit?.kind === "medicine") {
      navigate("Catalogue");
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
      edit?.kind === "move"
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
    <div className="grid min-w-0 gap-5 wrap-anywhere">
      <Title
        title="Medicine Inventory"
        subtitle="Manage your catalogue, stock and batch expiry."
      >
        <div className="flex gap-2 flex-wrap">
          <Button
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
            Add Stock
          </Button>
          <Button onClick={() => open({ kind: "medicine" })}>
            <Plus size={18} />
            Add Medicine
          </Button>
        </div>
      </Title>
      {notice && (
        <p
          role="status"
          className="fixed z-50 bottom-5 right-4 left-4 sm:left-auto p-4 shadow-lg border rounded-xl bg-card font-semibold"
        >
          {notice}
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
            Back to {tab}
          </Button>
          {focus.kind === "inventory" ? (
            <Details key={revision} id={focus.id} open={open} />
          ) : (
            <MedicineView key={revision} id={focus.id} open={open} />
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6 gap-3">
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
                  {label}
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
                aria-pressed={t === tab}
                onClick={() => navigate(t)}
              >
                {t}
              </Button>
            ))}
          </div>
          {tab === "History" ? (
            <History />
          ) : (
            <>
              <Card className="p-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 items-end">
                <label className="min-w-0 sm:col-span-2">
                  <span className="flex items-center gap-2">
                    <Search size={16} />
                    Search medicines
                  </span>
                  <input
                    id="stock-search"
                    type="search"
                    className={control}
                    maxLength={80}
                    placeholder="Brand, ingredient, maker or ID"
                    value={search}
                    onChange={(e) => type(e.target.value)}
                  />
                </label>
                <label>
                  Records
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
                    <option value="false">Active</option>
                    <option value="true">Archived</option>
                  </select>
                </label>
                <label>
                  Sort
                  <select
                    className={control}
                    value={params.sort}
                    onChange={(e) => change("sort", e.target.value)}
                  >
                    <option value="name">Brand A–Z</option>
                    <option value="recent">Recently updated</option>
                    {!catalogue && (
                      <option value="available">
                        Available · lowest first
                      </option>
                    )}
                  </select>
                </label>
                <label>
                  Dosage form
                  <select
                    className={control}
                    value={params.form}
                    onChange={(e) => change("form", e.target.value)}
                  >
                    <option value="">All forms</option>
                    {forms.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                {!catalogue && params.archived === "false" && (
                  <label>
                    Stock filter
                    <select
                      className={control}
                      value={params.filter}
                      onChange={(e) => change("filter", e.target.value)}
                    >
                      <option value="">All stock</option>
                      {[
                        ...metrics.slice(1).map((x) => x[2]),
                        "damaged",
                        "quarantined",
                        "visible",
                        "tracked",
                      ].map((v) => (
                        <option key={v} value={v}>
                          {v.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <Button variant="ghost" onClick={() => navigate(tab)}>
                  Clear filters
                </Button>
                {!catalogue && (
                  <Button variant="ghost" onClick={() => navigate("Catalogue")}>
                    <PackagePlus size={18} />
                    Link medicine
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
      {edit && (
        <Editor edit={edit} saved={saved} close={() => open(undefined)} />
      )}
    </div>
  );
}
