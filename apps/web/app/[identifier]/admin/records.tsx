"use client";
import { captureSuccess } from "@/app/burst";

import { Removal } from "./removal";

import { UploadProgress } from "./upload-progress";
import { confirmAction } from "@/app/confirmation";
import { useCopy, useIndia } from "@/i18n/copy";

import { Pencil, Save } from "lucide-react";
import { RecordVisibility } from "./website-preview/display";
import { useEditor } from "./use-editor";
import { useState, useRef } from "react";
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
import { PortraitCrop } from "./portrait-crop";
import { AnimatedButton, useSuccess } from "@/app/action-motion";

import { Zoom } from "../_site/gallery";
import { Uploads, Avatar, usePreview } from "./uploads";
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
  const ui = useCopy();

  const warning = ["Soon", "Passed", "Unknown"].includes(r.indicator);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        <span className="px-3 py-1.5 bg-muted rounded-full">
          {r.archivedAt
            ? ui("Archived")
            : ui("Owner-reported · ") + ui(r.fields.status)}
        </span>
        {r.primary && (
          <span className="inline-flex gap-1 items-center text-plum-700 dark:text-plum-300">
            <Star size={15} />
            {ui("Primary")}
          </span>
        )}
      </div>
      <p
        className={
          warning ? "text-amber-800 dark:text-amber-300" : "text-secondary"
        }
      >
        {r.fields.due &&
          (r.fields.validity === "RENEWAL" ? ui("Renewal") : ui("Expiry")) +
            " · " +
            r.fields.due +
            " · "}
        {ui(dates[r.indicator])}
      </p>
    </div>
  );
}
type Mode = "list" | "new" | "view" | "edit";
export default function Records({ kind: k }: { kind: Kind }) {
  const ui = useCopy();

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
    info(ui(notice));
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
      {ui(name)}
      <select
        className={control}
        value={q[key]}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">{ui("All")}</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {ui(dates[v] ?? v)}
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
            : (mode === "new"
                ? ui("Add ")
                : mode === "edit"
                  ? ui("Edit ")
                  : "") +
              label(k) +
              (mode === "view" ? ui(" details") : "")
        }
        subtitle={subtitle}
      >
        {mode === "list" && (
          <Button data-liquid="subtle" onClick={() => open("new")}>
            <Plus size={18} />
            {ui("Add")} {ui(label(k))}
          </Button>
        )}
      </Title>
      <p className="rounded-xl bg-muted p-3">
        {ui(
          "Owner-provided information · Pharmora has not independently verified these records. Recorded dates are reminders only.",
        )}
      </p>
      {notice && <p role="status">{ui(notice)}</p>}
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
                {ui("Search records")}
                <input
                  name="search"
                  type="search"
                  defaultValue={q.search}
                  maxLength={80}
                  className={control}
                  placeholder={ui("Name, number or authority")}
                />
              </label>
              <Button>
                <Search size={16} />
                {ui("Search")}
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
                {ui("Lifecycle")}
                <select
                  className={control}
                  value={q.archived}
                  onChange={(e) => update("archived", e.target.value)}
                >
                  <option value="false">{ui("Current records")}</option>
                  <option value="true">{ui("Archived")}</option>
                </select>
              </label>
              <label>
                {ui("Sort by")}{" "}
                <span data-sort-arrow={q.sortOrder} aria-hidden>
                  ↑
                </span>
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
                  <option value="updatedAt">{ui("Last updated")}</option>
                  <option value="name">{ui("Name")}</option>
                  <option value="number">{ui("Number")}</option>
                  <option value="due">{ui("Recorded date")}</option>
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
  const ui = useCopy();

  const { value, pending } = useResource<PageResult>(path);
  if (!value) return pending;
  const { page, limit, total, items } = value;
  return (
    <>
      {!items.length && (
        <Block title={ui("No matching records")}>
          <p>
            {ui("Try another filter or add your first")} {ui(label(k))}.
          </p>
        </Block>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {items.map((r) => (
          <Card
            data-order=""
            data-flip-id={k + r.id}
            key={r.id}
            data-record={k + "/" + r.id}
            className="min-w-0 p-5 grid gap-4"
          >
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
                {r.files.filter((f) => f.slot !== "photo").length}{" "}
                {ui("documents")}
              </span>
              <Removal
                path={k + "/" + r.id}
                name={
                  (k === "licences" ? r.fields.number : r.fields.name) || r.id
                }
                archived={!!r.archivedAt}
                version={r.version}
              />
              <Button variant="ghost" onClick={() => open("view", r.id)}>
                {ui("View & files")}
              </Button>
              {!r.archivedAt && (
                <Button onClick={() => open("edit", r.id)}>
                  <Pencil size={16} />
                  {ui("Edit")}
                </Button>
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
          {ui("Previous")}
        </Button>
        {page} / {Math.max(1, Math.ceil(total / limit))}
        <Button
          variant="ghost"
          disabled={page * limit >= total}
          onClick={() => go(page + 1)}
        >
          {ui("Next")}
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
  const ui = useCopy();

  const cancel = useRef<AbortController | null>(null);
  const { request } = useOwner();
  const [file, pick] = useState<File>(),
    [progress, percent] = useState<number>();
  const src = usePreview(file),
    tick = useSuccess(),
    { hindi } = useIndia();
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
      !(await confirmAction(
        ui("Deactivate and clear the primary designation?"),
      ))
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
      if (file && !row) {
        const body = new FormData();
        body.append("file", file);
        cancel.current = new AbortController();
        try {
          await request(
            k +
              "/" +
              result.id +
              "/media/" +
              (k === "licences" ? "certificate" : "photo"),
            "POST",
            body,
            { onProgress: percent, signal: cancel.current.signal },
          );
        } catch (e) {
          open(
            "view",
            result.id,
            (hindi
              ? "रिकॉर्ड सहेजा गया। चित्र फिर अपलोड करें। "
              : "Record saved. Retry the image in Manage documents. ") +
              ui(message(e)),
          );
          return;
        }
      }
      percent(undefined);
      tick.mark();
      captureSuccess(document.querySelector('[data-pop="records"]'))();

      open("view", result.id, label(k) + " saved.");
    } catch (e) {
      fail(e);
      working(false);
    }
  }
  return (
    <Block title={ui(label(k)) + ui(" information")}>
      <form onSubmit={(event) => validate(submit, fail)(event)}>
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
          {!row && (
            <div className="my-4 grid gap-3">
              <label>
                {hindi ? "निजी दस्तावेज़" : "Private document"} ·{" "}
                {ui(k === "licences" ? "Licence image" : "Profile photo")} ·
                JPEG, PNG, WebP · 5 MB
                <input
                  className="block my-2 max-w-full"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const next = e.target.files?.[0];
                    e.target.value = "";
                    fail(null);
                    pick(undefined);
                    if (!next) return;
                    if (
                      !next.size ||
                      next.size > 5242880 ||
                      !["image/jpeg", "image/png", "image/webp"].includes(
                        next.type,
                      )
                    ) {
                      fail(
                        Error(
                          ui("Choose a nonempty file up to 5 MB.") +
                            " JPEG, PNG, WebP",
                        ),
                      );
                      return;
                    }
                    pick(next);
                    mark(true);
                  }}
                />
              </label>
              {src && (
                <div className="max-w-xs">
                  <Zoom src={src} label={ui("Selected preview")} />
                  {k === "pharmacists" && (
                    <PortraitCrop src={src} apply={pick} />
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => pick(undefined)}
                  >
                    {ui("Remove")}
                  </Button>
                </div>
              )}
            </div>
          )}
          {Boolean(error) && (
            <p role="alert" className="mt-4 text-red-700 dark:text-red-300">
              {ui(message(error))}
            </p>
          )}
          <div className="flex flex-wrap mt-6 gap-3">
            <AnimatedButton
              data-pop="records"
              data-liquid="subtle"
              disabled={!dirty || busy}
              busy={busy && !tick.success && progress === undefined}
              success={tick.success}
            >
              <Save size={16} />
              {ui("Save ") + ui(label(k))}
            </AnimatedButton>
            <Button
              type="button"
              variant="ghost"
              onClick={async () => {
                if (
                  !dirty ||
                  (await confirmAction(ui("Discard your unsaved changes?")))
                )
                  open("list");
              }}
            >
              {ui("Cancel")}
            </Button>
          </div>
        </fieldset>
        <UploadProgress
          value={progress}
          cancel={() => cancel.current?.abort()}
        />
      </form>
      {row && (
        <Uploads
          path={k + "/" + row.id + "/media"}
          name={row.fields.name}
          initial={row.files}
          recordVersion={row.version}
          readonly={!!row.archivedAt}
        />
      )}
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
  const ui = useCopy();
  const india = useIndia();

  const { request } = useOwner(),
    { value: r, pending, reload } = useResource<Entry>(k + "/" + id);
  const [error, fail] = useState(""),
    [busy, working] = useState(false);
  if (!r) return pending;
  if (edit) return <Editor k={k} open={open} row={r} />;
  const setPrimary = async () => {
    if (
      !(await confirmAction(
        ui("Set this person as primary and replace any previous designation?"),
      ))
    )
      return;
    working(true);
    fail("");
    try {
      await request(k + "/" + id + "/set-primary", "POST", {
        version: r.version,
      });
      refreshDashboard();
      reload();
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
          {ui("Back to list")}
        </Button>
        {!r.archivedAt && (
          <Button onClick={() => open("edit", id)}>
            <Pencil size={16} />
            {ui("Edit")}
          </Button>
        )}
        {k === "pharmacists" &&
          !r.primary &&
          !r.archivedAt &&
          r.fields.status === "ACTIVE" && (
            <Button disabled={busy} onClick={setPrimary}>
              {ui("Set primary")}
            </Button>
          )}
        <Removal
          path={k + "/" + r.id}
          name={(k === "licences" ? r.fields.number : r.fields.name) || r.id}
          archived={!!r.archivedAt}
          version={r.version}
        />
      </div>
      {error && <p role="alert">{ui(error)}</p>}
      {!r.archivedAt && <RecordVisibility kind={k} id={id} />}
      <div className="grid gap-5 xl:grid-cols-2 items-start">
        <Block title={r.fields.name}>
          <Indicator row={r} />
          <dl className="grid gap-4 mt-5">
            {spec(k, r.fields).map(([key, title]) => (
              <div key={key}>
                <dt className="text-secondary">{ui(title.replace("*", ""))}</dt>
                <dd>
                  {r.fields[key]
                    ? ["status", "validity", "association"].includes(key)
                      ? ui(r.fields[key])
                      : r.fields[key]
                    : ui("Not recorded")}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs text-secondary">
            {ui("Created")} {india.date(r.createdAt)} {ui("· Updated")}{" "}
            {india.date(r.updatedAt)}{" "}
            {r.archivedAt && ui(" · Archived ") + india.date(r.archivedAt)}
          </p>
        </Block>
        <Block title={ui("Manage documents")}>
          <Uploads
            path={k + "/" + id + "/media"}
            name={r.fields.name}
            initial={r.files}
            recordVersion={r.version}
            readonly={Boolean(r.archivedAt)}
          />
        </Block>
      </div>
    </>
  );
}
