"use client";
import { useEditor } from "./use-editor";
import { useState } from "react";
import { Button, Card } from "@pharmora/ui";
import { FileBadge, Plus, Search, Star } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { Kind, Entry, PageResult } from "@pharmora/types";
import {
  Block,
  Title,
  Stats,
  Fields,
  useResource,
  useDirty,
  useOwner,
  refreshDashboard,
  control,
  message,
  changed,
  type Spec,
  type Values,
} from "./controls";
import { Uploads, Avatar } from "./uploads";
const categories = [
  "Form 20",
  "Form 21",
  "Form 20B",
  "Form 21B",
  "Form 20F",
  "Form 20G",
  "Other",
];
const associations = ["Full-time", "Part-time", "Contractual", "Other"];
const statuses = ["UNKNOWN", "ACTIVE", "SUSPENDED", "CANCELLED", "SURRENDERED"];
const validity = ["UNKNOWN", "EXPIRY", "RENEWAL", "NONE"];
const dates: Values = {
  Soon: "Due within the reminder window",
  Passed: "Recorded date passed",
  Upcoming: "Future date recorded",
  Unknown: "Validity details unavailable",
  Unspecified: "No specified expiry",
};
const label = (k: Kind) => (k === "licences" ? "Licence" : "Pharmacist");
const date = (d: string) => new Date(d).toLocaleString("en-IN");
function spec(k: Kind, v: Values): Spec[] {
  const l = k === "licences";
  const fields: Spec[] = l
    ? [
        ["number", "Licence number *"],
        ["category", "Category or form *"],
        ["name", "Licence holder *"],
        ["authority", "Issuing authority"],
        ["state", "Issuing state"],
        ["status", "Owner-declared status", statuses],
      ]
    : [
        ["name", "Full name *"],
        ["designation", "Designation"],
        ["qualification", "Qualification"],
        ["number", "Registration number *"],
        ["authority", "Registration council or authority *"],
        ["state", "Registration state"],
        ["category", "Association type", associations],
        ["status", "Association status", ["ACTIVE", "INACTIVE"]],
        ["start", "Association start", "date"],
        ["end", "Association end", "date"],
        ["phone", "Private phone", "tel"],
        ["email", "Private email", "email"],
      ];
  fields.push(
    ["issued", l ? "Issue date" : "Registration date", "date"],
    ["validity", "Validity type", validity],
  );
  if (["EXPIRY", "RENEWAL"].includes(v.validity))
    fields.push([
      "due",
      v.validity === "EXPIRY" ? "Expiry date *" : "Retention or renewal date *",
      "date",
    ]);
  fields.push(["notes", l ? "Private remarks" : "Internal notes", "textarea"]);
  return fields;
}
function Indicator({ row: r }: { row: Entry }) {
  const warning = ["Soon", "Passed", "Unknown"].includes(r.indicator);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        <span className="px-3 py-1.5 bg-muted rounded-full">
          {r.archivedAt ? "Archived" : "Owner-reported · " + r.fields.status}
        </span>
        {r.primary && (
          <span className="inline-flex gap-1 items-center text-blue-700 dark:text-blue-300">
            <Star size={15} />
            Primary
          </span>
        )}
      </div>
      <p
        className={
          warning ? "text-amber-800 dark:text-amber-300" : "text-secondary"
        }
      >
        {r.fields.due &&
          (r.fields.validity === "RENEWAL" ? "Renewal" : "Expiry") +
            " · " +
            r.fields.due +
            " · "}
        {dates[r.indicator]}
      </p>
    </div>
  );
}
type Mode = "list" | "new" | "view" | "edit";
export default function Records({ kind: k }: { kind: Kind }) {
  const { data } = useOwner(),
    l = k === "licences";
  const params = useSearchParams();
  const [mode, show] = useState<Mode>(
      params.get("add") === "1" ? "new" : "list",
    ),
    [id, identify] = useState("");
  const [q, filter] = useState({
    search: "",
    category: "",
    status: "",
    dateStatus: "",
    archived: "false",
    sortBy: "updatedAt",
    sortOrder: "desc",
  });
  const [page, go] = useState(1),
    [notice, info] = useState("");
  const { licences: x, pharmacists: y } = data.summary;
  function open(mode: Mode, id = "", notice = "") {
    info(notice);
    identify(id);
    show(mode);
    window.scrollTo(0, 0);
  }
  const update = (key: string, value: string) => {
    go(1);
    filter({ ...q, [key]: value });
  };
  const title = l ? "Drug Licences" : "Pharmacists";
  const subtitle = l
    ? "Manage licence records and private supporting documents."
    : "Manage professional records and associations. These records grant no account access.";
  const options = (name: string, key: keyof typeof q, values: string[]) => (
    <label className="min-w-0">
      {name}
      <select
        className={control}
        value={q[key]}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">All</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {dates[v] ?? v}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="grid gap-5">
      <Title
        title={
          mode === "list"
            ? title
            : (mode === "new" ? "Add " : mode === "edit" ? "Edit " : "") +
              label(k) +
              (mode === "view" ? " details" : "")
        }
        subtitle={subtitle}
      >
        {mode === "list" && (
          <Button onClick={() => open("new")}>
            <Plus size={18} />
            Add {label(k)}
          </Button>
        )}
      </Title>
      <p className="rounded-xl bg-muted p-3">
        Owner-provided information · Pharmora has not independently verified
        these records. Recorded dates are reminders only.
      </p>
      {notice && <p role="status">{notice}</p>}
      {mode === "list" ? (
        <>
          <Stats
            items={
              l
                ? [
                    ["Non-archived", x.total],
                    ["Due soon", x.soon],
                    ["Date passed", x.passed],
                    ["Incomplete validity", x.unknown],
                  ]
                : [
                    ["Non-archived", y.total],
                    ["Active associations", y.active],
                    ["Primary pharmacist", y.primary ?? "Unassigned"],
                    ["Dates to review", y.review],
                  ]
            }
          />
          <Card className="p-4 grid gap-4">
            <form
              key={q.search}
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                update(
                  "search",
                  String(new FormData(e.currentTarget).get("search") ?? ""),
                );
              }}
            >
              <label className="flex-1 min-w-0">
                Search records
                <input
                  name="search"
                  type="search"
                  defaultValue={q.search}
                  maxLength={80}
                  className={control}
                  placeholder="Name, number or authority"
                />
              </label>
              <Button>
                <Search size={16} />
                Search
              </Button>
            </form>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5 text-xs font-medium">
              {options(
                l ? "Category" : "Association",
                "category",
                l ? categories : associations,
              )}
              {options(
                "Reported status",
                "status",
                l ? statuses : ["ACTIVE", "INACTIVE"],
              )}
              {options("Recorded date", "dateStatus", Object.keys(dates))}
              <label>
                Lifecycle
                <select
                  className={control}
                  value={q.archived}
                  onChange={(e) => update("archived", e.target.value)}
                >
                  <option value="false">Current records</option>
                  <option value="true">Archived</option>
                </select>
              </label>
              <label>
                Sort by
                <select
                  className={control}
                  value={q.sortBy}
                  onChange={(e) => {
                    filter({
                      ...q,
                      sortBy: e.target.value,
                      sortOrder:
                        e.target.value === "updatedAt" ? "desc" : "asc",
                    });
                    go(1);
                  }}
                >
                  <option value="updatedAt">Last updated</option>
                  <option value="name">Name</option>
                  <option value="number">Number</option>
                  <option value="due">Recorded date</option>
                </select>
              </label>
            </div>
          </Card>
          <List
            k={k}
            path={
              k +
              "?" +
              new URLSearchParams({ ...q, page: String(page), limit: "12" })
            }
            open={open}
            go={go}
          />
        </>
      ) : mode === "new" ? (
        <Editor k={k} open={open} />
      ) : (
        <Detail
          key={mode + id}
          k={k}
          id={id}
          edit={mode === "edit"}
          open={open}
        />
      )}
    </div>
  );
}
type Open = (mode: Mode, id?: string, notice?: string) => void;
function List({
  k,
  path,
  open,
  go,
}: {
  k: Kind;
  path: string;
  open: Open;
  go: (i: number) => void;
}) {
  const { value, pending } = useResource<PageResult>(path);
  if (!value) return pending;
  const { page, limit, total, items } = value;
  return (
    <>
      {!items.length && (
        <Block title="No matching records">
          <p>Try another filter or add your first {label(k).toLowerCase()}.</p>
        </Block>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {items.map((r) => (
          <Card key={r.id} className="min-w-0 p-5 grid gap-4">
            <div className="flex gap-3 items-center">
              {k === "pharmacists" ? (
                <Avatar name={r.fields.name} path={photo(r)} />
              ) : (
                <FileBadge className="size-12 p-3 bg-muted rounded-xl shrink-0" />
              )}
              <div>
                <h2 className="text-lg font-bold">
                  {k === "licences" ? r.fields.number : r.fields.name}
                </h2>
                <p className="text-secondary">
                  {k === "licences" ? r.fields.name : r.fields.number}
                </p>
              </div>
            </div>
            <p>
              {[r.fields.category, r.fields.qualification, r.fields.authority]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <Indicator row={r} />
            <div className="border-t pt-3 flex flex-wrap items-center gap-2">
              <span className="mr-auto text-secondary">
                {r.files.filter((f) => f.slot !== "photo").length} documents
              </span>
              <Button variant="ghost" onClick={() => open("view", r.id)}>
                View & files
              </Button>
              {!r.archivedAt && (
                <Button onClick={() => open("edit", r.id)}>Edit</Button>
              )}
            </div>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 items-center justify-center">
        <Button
          variant="ghost"
          disabled={page === 1}
          onClick={() => go(page - 1)}
        >
          Previous
        </Button>
        {page} / {Math.max(1, Math.ceil(total / limit))}
        <Button
          variant="ghost"
          disabled={page * limit >= total}
          onClick={() => go(page + 1)}
        >
          Next
        </Button>
      </div>
    </>
  );
}
function photo(r: Entry) {
  const file = r.files.find((f) => f.slot === "photo");
  return file ? "pharmacists/" + r.id + "/media/" + file.id : undefined;
}
function Editor({ k, open, row }: { k: Kind; open: Open; row?: Entry }) {
  const { request } = useOwner();
  const { values, change, validate } = useEditor(
    k,
    row?.fields ?? {
      validity: "UNKNOWN",
      status: k === "licences" ? "UNKNOWN" : "ACTIVE",
      category: k === "licences" ? "" : "Other",
    },
  );
  const [dirty, mark] = useState(false),
    [busy, working] = useState(false),
    [error, fail] = useState<unknown>();
  useDirty(dirty);
  async function submit() {
    if (busy) return;
    if (
      row?.primary &&
      values.status !== "ACTIVE" &&
      !confirm("Deactivate and clear the primary designation?")
    )
      return;
    working(true);
    try {
      const result = await request<Entry>(
        row ? k + "/" + row.id : k,
        row ? "PATCH" : "POST",
        row
          ? { version: row.version, fields: changed(row.fields, values) }
          : values,
      );
      refreshDashboard();
      open("view", result.id, label(k) + " saved.");
    } catch (e) {
      fail(e);
      working(false);
    }
  }
  return (
    <Block title={label(k) + " information"}>
      <form onSubmit={validate(submit, fail)}>
        <fieldset disabled={busy}>
          <datalist id="licence-categories">
            {categories.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </datalist>
          <Fields
            spec={spec(k, values)}
            values={values}
            change={(key, v) => {
              change(key, v);
              mark(true);
              fail(null);
            }}
            error={error}
          />
          {Boolean(error) && (
            <p role="alert" className="mt-4 text-red-700 dark:text-red-300">
              {message(error)}
            </p>
          )}
          <div className="flex flex-wrap mt-6 gap-3">
            <Button disabled={!dirty || busy}>
              {busy ? "Saving…" : "Save " + label(k)}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                if (!dirty || confirm("Discard your unsaved changes?"))
                  open("list");
              }}
            >
              Cancel
            </Button>
          </div>
        </fieldset>
      </form>
    </Block>
  );
}
function Detail({
  k,
  id,
  open,
  edit,
}: {
  k: Kind;
  id: string;
  open: Open;
  edit: boolean;
}) {
  const { request } = useOwner(),
    { value: r, pending, reload } = useResource<Entry>(k + "/" + id);
  const [error, fail] = useState(""),
    [busy, working] = useState(false);
  if (!r) return pending;
  if (edit) return <Editor k={k} open={open} row={r} />;
  const action = async (act: string) => {
    if (
      !confirm(
        act === "set-primary"
          ? "Set this person as primary and replace any previous designation?"
          : act === "restore"
            ? "Restore this record?"
            : "Archive this record and retain its documents?" +
              (r.primary ? " This clears the primary designation." : ""),
      )
    )
      return;
    working(true);
    fail("");
    try {
      await request(k + "/" + id + "/" + act, "POST", { version: r.version });
      refreshDashboard();
      if (act === "set-primary") reload();
      else
        open(
          "list",
          "",
          "Record " + (act === "restore" ? "restored." : "archived."),
        );
    } catch (e) {
      fail(message(e));
    } finally {
      working(false);
    }
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => open("list")}>
          Back to list
        </Button>
        {!r.archivedAt && (
          <Button onClick={() => open("edit", id)}>Edit</Button>
        )}
        {k === "pharmacists" &&
          !r.primary &&
          !r.archivedAt &&
          r.fields.status === "ACTIVE" && (
            <Button disabled={busy} onClick={() => action("set-primary")}>
              Set primary
            </Button>
          )}
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => action(r.archivedAt ? "restore" : "archive")}
        >
          {r.archivedAt ? "Restore" : "Archive"}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="grid gap-5 xl:grid-cols-2 items-start">
        <Block title={r.fields.name}>
          <Indicator row={r} />
          <dl className="grid gap-4 mt-5">
            {spec(k, r.fields).map(([key, title]) => (
              <div key={key}>
                <dt className="text-secondary">{title.replace("*", "")}</dt>
                <dd>{r.fields[key] || "Not recorded"}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs text-secondary">
            Created {date(r.createdAt)} · Updated {date(r.updatedAt)}{" "}
            {r.archivedAt && " · Archived " + date(r.archivedAt)}
          </p>
        </Block>
        <Block title="Manage documents">
          <Uploads
            path={k + "/" + id + "/media"}
            name={r.fields.name}
            initial={r.files}
            readonly={Boolean(r.archivedAt)}
          />
        </Block>
      </div>
    </>
  );
}
