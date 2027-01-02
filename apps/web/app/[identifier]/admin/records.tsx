"use client";
import { explanation, problemCode, UserError } from "@/app/errors";
import { Camera, UploadCloud, RotateCw, Trash2, X } from "lucide-react";
import {
  dueType,
  mapCredential,
  noteLabels,
  type Hit,
  type Suggestion,
} from "./credential-fields";
import { captureSuccess } from "@/app/burst";

import { Removal } from "./removal";

import { UploadProgress } from "./upload-progress";
import { confirmAction } from "@/app/confirmation";
import { useCopy, useIndia } from "@/i18n/copy";

import { Pencil, Save } from "lucide-react";
import { RecordVisibility } from "./website-preview/display";
import { useEditor } from "./use-editor";
import { useState, useRef, useEffect } from "react";
import { Button, Card, Tooltip } from "@pharmora/ui";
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
    dateStatus: ["Soon", "Passed"].includes(params.get("dateStatus") ?? "")
      ? params.get("dateStatus")!
      : "",
    archived: "false",
    sortBy: "updatedAt",
    sortOrder: "desc",
  });
  const [page, go] = useState(1),
    [notice, info] = useState("");
  const { licences: x, pharmacists: y } = data.summary;
  const returnY = useRef(0);
  function open(next: Mode, id = "", notice = "") {
    info(ui(notice));
    identify(id);
    show(next);
    if (next === "list")
      requestAnimationFrame(() => window.scrollTo(0, returnY.current));
    else {
      if (mode === "list") returnY.current = window.scrollY;
      window.scrollTo(0, 0);
    }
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
function activeReview(ticket: Receipt) {
  return Date.parse(ticket.expiresAt) > Date.now();
}
type Receipt = { intent: string; assetId: string; expiresAt: string };
const scanErrors = {
  damaged: "SCAN_DAMAGED",
  unreadable: "SCAN_UNREADABLE",
  sensitive: "SCAN_SENSITIVE",
  initialization: "SCAN_INITIALIZATION",
  retrieval: "SCAN_RETRIEVAL",
  processing: "SCAN_PROCESSING",
} as const;
function ReadCertificate({
  row,
  k,
  apply,
  processing,
}: {
  row: Entry;
  k: Kind;
  apply: (hits: Hit[]) => void;
  processing: (active: boolean) => void;
}) {
  const { request } = useOwner(),
    { hindi } = useIndia(),
    ui = useCopy();
  const t = (en: string, hi: string) => (hindi ? hi : en);
  const [busy, work] = useState(false),
    [error, fail] = useState(""),
    [file, pick] = useState<Blob>();
  const src = usePreview(file);
  async function read(id: string) {
    const path = k + "/" + row.id + "/media/" + id;
    work(true);
    fail("");
    processing(true);
    pick(undefined);
    try {
      const original = await request<Blob>(path, "GET", undefined, {
        binary: true,
      });
      pick(original);
      apply(await request<Hit[]>(path + "/suggestions", "POST"));
    } catch (e) {
      fail(message(e));
    } finally {
      work(false);
      processing(false);
    }
  }
  const files = row.files.filter((f) =>
    ["certificate", "registration", "qualification", "renewal"].includes(
      f.slot,
    ),
  );
  if (!files.length) return null;
  return (
    <details className="border rounded-2xl p-4 mb-4">
      <summary className="cursor-pointer font-semibold">
        {t("Read an attached certificate", "संलग्न प्रमाणपत्र पढ़ें")}
      </summary>
      <p>
        {t(
          "English labels only. Check each suggestion against the original. Never use a patient document.",
          "केवल अंग्रेज़ी लेबल। हर सुझाव मूल दस्तावेज़ से मिलाएँ। मरीज़ का दस्तावेज़ न लगाएँ।",
        )}
      </p>
      {files.map((f) => (
        <Button
          key={f.id}
          type="button"
          disabled={busy}
          onClick={() => void read(f.id)}
        >
          {t("Scan", "स्कैन करें")} · {ui(f.slot)}
        </Button>
      ))}
      {busy && <p role="status">{t("Reading document…", "दस्तावेज़ पढ़ रहे हैं…")}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {src && (
          <div className="relative overflow-hidden">
            {file?.type.startsWith("image/") ? (
              <Zoom src={src} label={ui("Selected preview")} />
            ) : (
              <a
                className="underline"
                href={src}
                target="_blank"
                rel="noreferrer"
                download="certificate.pdf"
              >
                {t("Download original", "मूल दस्तावेज़ डाउनलोड करें")}
              </a>
            )}
            {busy && <div aria-hidden className="certificate-scan" />}
          </div>
        )}
      </div>
    </details>
  );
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
  const { getValues, values, change, validate } = useEditor(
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
  const scan = useRef<AbortController | null>(null),
    manual = useRef(new Set<string>()),
    picker = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null);
  const [certificate, selectCertificate] = useState<File>(),
    [receipt, stage] = useState<Receipt>(),
    [phase, report] = useState(""),
    [filled, highlight] = useState<string[]>(),
    [pendingHits, suggest] = useState<Suggestion[]>([]),
    [detected, countDetected] = useState(0),
    [upload, setUpload] = useState<number>(),
    [attachedBusy, processing] = useState(false),
    [problem, warn] = useState(""),
    [expired, expire] = useState(false),
    [blocked, block] = useState(false);
  const original = usePreview(
    certificate?.type.startsWith("image/") ? certificate : undefined,
  );
  const t = (en: string, hi: string) => (hindi ? hi : en);
  useEffect(() => () => scan.current?.abort(), []);
  useEffect(() => {
    if (!receipt) return;
    const timer = setTimeout(
      () => expire(true),
      Math.max(0, Date.parse(receipt.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [receipt]);
  const pendingTransfer = useRef<Receipt | undefined>(undefined);
  const reading = upload !== undefined || attachedBusy;
  function resetScan(keepValues = false) {
    pendingTransfer.current = undefined;
    scan.current?.abort();
    if (!keepValues)
      for (const key of filled ?? [])
        if (!manual.current.has(key))
          change(key, key === "validity" ? "UNKNOWN" : "");
    selectCertificate(undefined);
    stage(undefined);
    highlight(undefined);
    suggest([]);
    countDetected(0);
    warn("");
    report("");
    expire(false);
    block(false);
    setUpload(undefined);
  }
  const notesLabels = noteLabels(t);
  const missing = spec(k, values).filter(
    ([key, title]) => title.endsWith("*") && !values[key]?.trim(),
  );
  const reviewKeys = [...new Set(pendingHits.map((h) => h.field))];
  const note = (hit: Hit) => notesLabels[hit.key] + " – " + hit.value;
  function populate(hits: Hit[], retain = true) {
    const current = getValues(),
      keys = new Set(
        retain ? filled?.filter((key) => !manual.current.has(key)) : [],
      );
    const { patch, pending } = mapCredential(hits, current, manual.current, t);
    for (const [key, value] of Object.entries(patch)) {
      change(key, value);
      keys.add(key);
    }
    if (keys.size) mark(true);
    highlight([...keys]);
    suggest(pending);
    countDetected(new Set(hits.map((h) => h.key)).size);
    report(t("Ready for review", "समीक्षा के लिए तैयार"));
  }
  async function accept(hit: (typeof pendingHits)[number]) {
    const current = getValues(),
      date = hit.key === "due" || hit.key === "renewal";
    const key = date ? "due" : hit.field;
    const replacing =
      key !== "notes" &&
      (!!current[key] ||
        (date &&
          current.validity !== "UNKNOWN" &&
          current.validity !== dueType(hit)));
    if (
      replacing &&
      !(await confirmAction(
        t(
          "Replace your current entry with the scanned value?",
          "मौजूदा विवरण को स्कैन किए गए मान से बदलें?",
        ),
      ))
    )
      return;
    if (date) {
      change("validity", dueType(hit));
      manual.current.add("validity");
    }
    change(
      key,
      key === "notes"
        ? [current.notes, note(hit)].filter(Boolean).join("\n")
        : hit.value,
    );
    manual.current.add(key);
    suggest((list) =>
      list.filter(
        (x) =>
          x.key !== hit.key && !(date && ["due", "renewal"].includes(x.key)),
      ),
    );
    highlight((prev) => prev?.filter((x) => !manual.current.has(x)));
    mark(true);
    fail(null);
  }
  function reviewField(key: string) {
    if (!filled) return null;
    const candidates = pendingHits.filter((h) => h.field === key);
    return (
      <>
        {missing.some(([id]) => id === key) && (
          <p className="mt-1 text-sm font-medium">
            {t(
              "Required. Check the original and enter this detail.",
              "ज़रूरी है। मूल देखकर यह विवरण भरें।",
            )}
          </p>
        )}
        {candidates.map((hit) => (
          <div
            key={hit.key + ":" + hit.value}
            className="mt-2 grid gap-1 rounded-xl bg-muted p-3 text-sm break-words"
          >
            <p>{hit.reason}</p>
            <strong>
              {key === "notes"
                ? note(hit)
                : hit.key === "renewal"
                  ? ui("Retention / renewal") + " · " + hit.value
                  : hit.key === "due"
                    ? ui("Fixed expiry") + " · " + hit.value
                    : hit.value}
            </strong>
            <div className="flex gap-2 flex-wrap">
              <Button
                type="button"
                disabled={reading}
                onClick={() => void accept(hit)}
              >
                {key === "notes"
                  ? t("Add to notes", "टिप्पणी में जोड़ें")
                  : t("Use this value", "यह मान भरें")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => suggest((list) => list.filter((x) => x !== hit))}
              >
                {t("Dismiss", "छोड़ें")}
              </Button>
            </div>
          </div>
        ))}
      </>
    );
  }
  async function readDocument(doc: File, retry = false) {
    if (busy || reading) return;
    const reuse =
      retry && receipt && !expired && activeReview(receipt)
        ? receipt
        : undefined;
    if (!doc.size || doc.size > 10485760) {
      warn(explanation("FILE_SIZE"));
      return;
    }
    if (
      !/\.(pdf|jpe?g|png|webp)$/i.test(doc.name) ||
      (k !== "licences" && /\.webp$/i.test(doc.name))
    ) {
      warn(explanation("FILE_TYPE"));
      return;
    }
    if (!retry) resetScan();
    else {
      warn("");
      report("");
      block(false);
    }
    fail(null);
    mark(true);
    selectCertificate(doc);
    const controller = new AbortController();
    scan.current = controller;
    const signal = controller.signal,
      path = k + "/draft/media/read";
    let ticket = reuse;
    setUpload(ticket ? 100 : 0);
    try {
      if (!ticket) {
        const body = new FormData();
        body.append("file", doc);
        report(t("Uploading", "अपलोड हो रहा है"));
        const pending = pendingTransfer.current;
        if (pending && activeReview(pending)) {
          setUpload(100);
          report(t("Retrieving private document", "निजी दस्तावेज़ ला रहे हैं"));
          const { intent, assetId } = pending;
          const result = await request<{ expiresAt: string }>(
            path + "/complete",
            "POST",
            { intent, assetId },
            { signal },
          );
          ticket = { intent, assetId, expiresAt: result.expiresAt };
        } else
          ticket = await request<Receipt>(path, "POST", body, {
            onTransferred: (data) => {
              if (!signal.aborted) pendingTransfer.current = data;
            },
            signal,
            onProgress: (n) => {
              if (!signal.aborted) {
                setUpload(n);
                if (n === 100) report(t("Verifying upload", "अपलोड जाँच रहे हैं"));
              }
            },
          });
        if (signal.aborted) return;
        pendingTransfer.current = undefined;
        stage(ticket);
        expire(false);
      } else
        await request(
          path + "/" + ticket.intent + "/retry",
          "POST",
          undefined,
          { signal },
        );
      const stages: Record<string, string> = {
        queued: t("Queued for reading", "पढ़ने की प्रतीक्षा"),
        retrieving: t("Retrieving private document", "निजी दस्तावेज़ ला रहे हैं"),
        preparing: t("Preparing image", "चित्र तैयार हो रहा है"),
        initializing: t("Starting reader", "रीडर शुरू हो रहा है"),
        reading: t("Reading text", "पाठ पढ़ रहे हैं"),
        refining: t(
          "Checking licence number and form",
          "लाइसेंस नंबर और फ़ॉर्म की जाँच",
        ),
        identifying: t("Identifying details", "विवरण पहचान रहे हैं"),
      };
      report(stages.queued);
      while (!signal.aborted && activeReview(ticket)) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (signal.aborted) return;
        const result = await request<{
          phase: string;
          progress?: number;
          error?: keyof typeof scanErrors;
          hits: Hit[];
        }>(path + "/" + ticket.intent, "GET", undefined, {
          signal,
          quiet: true,
        });
        if (signal.aborted) return;
        if (result.phase === "failed") {
          block(result.error === "sensitive");
          throw new UserError(
            scanErrors[result.error ?? "processing"] ?? "SCAN_PROCESSING",
          );
        }
        if (result.phase === "done") {
          populate(result.hits, retry);
          return;
        }
        report(
          (stages[result.phase] ?? stages.queued) +
            (result.phase === "reading" && result.progress
              ? " · " + result.progress + "%"
              : ""),
        );
      }
      if (!signal.aborted) expire(true);
    } catch (e) {
      if (!signal.aborted) {
        report("");
        if (problemCode(e) !== "SCAN_RETRIEVAL")
          pendingTransfer.current = undefined;
        if (problemCode(e) === "FILE_EXPIRED") expire(true);
        warn(
          problemCode(e)
            ? message(e)
            : explanation(ticket ? "SCAN_PROCESSING" : "UPLOAD"),
        );
      }
    } finally {
      if (!signal.aborted) setUpload(undefined);
    }
  }
  function chooseDocument(e: React.ChangeEvent<HTMLInputElement>) {
    const doc = e.target.files?.[0];
    e.target.value = "";
    if (doc) void readDocument(doc);
  }
  useDirty(dirty);
  async function submit() {
    if (busy || reading || blocked || (certificate && !receipt)) return;
    if (receipt && Date.parse(receipt.expiresAt) <= Date.now()) {
      expire(true);
      report(
        t(
          "Review expired. Select the document again or remove it before saving.",
          "समय समाप्त। सहेजने से पहले दस्तावेज़ फिर चुनें या हटाएँ।",
        ),
      );
      return;
    }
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
      if (receipt && !row) {
        try {
          await request(k + "/" + result.id + "/media/attach/review", "POST", {
            intent: receipt.intent,
            assetId: receipt.assetId,
          });
        } catch {
          open(
            "view",
            result.id,
            t(
              "Record saved. Check Manage documents and attach any missing files there.",
              "रिकॉर्ड सहेजा गया। दस्तावेज़ प्रबंधन में छूटी हुई फ़ाइल जोड़ें।",
            ),
          );
          return;
        }
      }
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
      await tick.complete();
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
          {!row ? (
            <section
              className="credential-scanner"
              aria-busy={reading}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const doc = e.dataTransfer.files[0];
                if (doc && !reading) void readDocument(doc);
              }}
            >
              <div className="flex flex-wrap items-center gap-3 scan-row">
                {original ? (
                  <div className="scan-thumb">
                    <Zoom src={original} label={ui("Selected preview")} />
                    {reading && (
                      <div aria-hidden className="certificate-scan" />
                    )}
                  </div>
                ) : (
                  <FileBadge size={28} />
                )}
                <div className="flex-1 min-w-32 break-all">
                  <strong>
                    {certificate
                      ? certificate.name
                      : k === "licences"
                        ? t("Scan drug licence", "दवा लाइसेंस स्कैन करें")
                        : t(
                            "Scan registration certificate",
                            "पंजीकरण प्रमाणपत्र स्कैन करें",
                          )}
                  </strong>
                  <p className="text-xs text-secondary break-normal">
                    {certificate
                      ? Math.ceil(certificate.size / 1024) +
                        " KB · " +
                        t("Private document", "निजी दस्तावेज़")
                      : t("Drop here to autofill", "स्वतः भरने के लिए यहाँ छोड़ें") +
                        " · PDF, JPG, PNG" +
                        (k === "licences" ? ", WebP" : "") +
                        " · 10 MB"}
                  </p>
                </div>
                <input
                  type="file"
                  hidden
                  ref={picker}
                  accept={
                    "application/pdf,image/jpeg,image/png" +
                    (k === "licences" ? ",image/webp" : "")
                  }
                  onChange={chooseDocument}
                />
                <input
                  type="file"
                  hidden
                  ref={camera}
                  capture="environment"
                  accept="image/jpeg,image/png"
                  onChange={chooseDocument}
                />
                <Button
                  type="button"
                  disabled={reading}
                  onClick={() => picker.current?.click()}
                >
                  <UploadCloud size={16} />
                  {certificate
                    ? t("Replace document", "दस्तावेज़ बदलें")
                    : t("Choose file", "फ़ाइल चुनें")}
                </Button>
                <Button
                  type="button"
                  disabled={reading}
                  variant="ghost"
                  onClick={() => camera.current?.click()}
                >
                  <Camera size={16} />
                  {t("Camera", "कैमरा")}
                </Button>
              </div>
              <small>
                {t(
                  "English print · Up to 5 PDF pages · Review within 15 minutes. Never upload patient records.",
                  "अंग्रेज़ी प्रिंट · PDF के 5 पृष्ठ तक · 15 मिनट में जाँचें। मरीज़ के रिकॉर्ड अपलोड न करें।",
                )}
              </small>
              {reading && (
                <progress
                  aria-label={phase}
                  className="w-full h-2 accent-primary"
                  max={100}
                  value={
                    upload !== undefined && upload < 100 ? upload : undefined
                  }
                />
              )}
              {certificate && (
                <div className="flex flex-wrap gap-2">
                  {certificate.type === "application/pdf" && receipt && (
                    <button
                      className="underline"
                      type="button"
                      onClick={() => {
                        const url = URL.createObjectURL(certificate);
                        window.open(url, "_blank", "noopener,noreferrer");
                        setTimeout(() => URL.revokeObjectURL(url), 60000);
                      }}
                    >
                      {t("Preview PDF", "PDF देखें")}
                    </button>
                  )}
                  {!reading && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => void readDocument(certificate, true)}
                    >
                      <RotateCw size={15} />
                      {problem || expired
                        ? t("Retry scan", "फिर कोशिश करें")
                        : t("Scan again", "फिर स्कैन करें")}
                    </Button>
                  )}
                  <Tooltip label={ui(reading ? "Cancel" : "Remove")}>
                    <Button
                      type="button"
                      aria-label={ui(reading ? "Cancel" : "Remove")}
                      variant="ghost"
                      onClick={() => resetScan()}
                    >
                      {reading ? <X size={18} /> : <Trash2 size={18} />}
                    </Button>
                  </Tooltip>
                  {(expired || problem || reading) && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        resetScan(true);
                        document
                          .getElementById(k === "licences" ? "number" : "name")
                          ?.focus();
                      }}
                    >
                      {t("Enter manually", "खुद भरें")}
                    </Button>
                  )}
                </div>
              )}
            </section>
          ) : (
            <ReadCertificate
              key={row.id}
              row={row}
              k={k}
              apply={populate}
              processing={processing}
            />
          )}
          {(phase || problem || expired) && (
            <p
              className="my-3 text-sm font-semibold"
              role={problem || expired ? "alert" : "status"}
            >
              {expired ? explanation("FILE_EXPIRED") : problem || phase}
            </p>
          )}
          {filled && !reading && (
            <div className="my-3 grid gap-1 text-sm" role="status">
              <strong>
                {t("Details detected", "मिले विवरण")} {detected} ·{" "}
                {t("Form fields filled", "भरे गए फ़ील्ड")} {filled.length} ·{" "}
                {t("To review", "जाँचें")} {reviewKeys.length} ·{" "}
                {t("Required fields missing", "ज़रूरी फ़ील्ड बाकी")}{" "}
                {missing.length}
              </strong>
              <p>
                {!detected
                  ? t(
                      "No clear labels found. Please enter the information from the original.",
                      "स्पष्ट लेबल नहीं मिले। कृपया मूल देखकर विवरण भरें।",
                    )
                  : reviewKeys.length || missing.length
                    ? t(
                        "We filled in the details we could read. Please review the highlighted fields before saving.",
                        "जो विवरण पढ़ सके, वे भर दिए हैं। सहेजने से पहले चिह्नित फ़ील्ड जाँचें।",
                      )
                    : t(
                        "Compare the filled details with your document before saving.",
                        "सहेजने से पहले भरे हुए विवरण मूल से मिलाएँ।",
                      )}
              </p>
              {missing.length > 0 && (
                <p>
                  {t("Still needed", "अभी ज़रूरी")} ·{" "}
                  {missing
                    .map(([, title]) => ui(title).replace(/ *\*$/, ""))
                    .join(", ")}
                </p>
              )}
              <small>
                {t(
                  "OCR is not official verification. Extra details are kept in private notes.",
                  "OCR आधिकारिक सत्यापन नहीं है। अतिरिक्त जानकारी निजी टिप्पणियों में रहती है।",
                )}
              </small>
            </div>
          )}
          <Fields
            scanned={filled}
            uncertain={reviewKeys}
            reviewField={reviewField}
            spec={spec(k, values)}
            values={values}
            change={(key, v) => {
              manual.current.add(key);

              if (key === "due") manual.current.add("validity");
              if (key === "validity") manual.current.add("due");
              highlight((prev) => prev?.filter((x) => !manual.current.has(x)));
              suggest((list) =>
                list.filter(
                  (x) =>
                    x.field !== key &&
                    !(key === "validity" && x.field === "due"),
                ),
              );
              change(key, v);
              mark(true);
              fail(null);
            }}
            error={error}
          />
          {!row && k === "pharmacists" && (
            <div className="my-4 grid gap-3">
              <label>
                {hindi ? "निजी दस्तावेज़" : "Private document"} ·{" "}
                {ui("Profile photo")} · JPEG, PNG, WebP · 5 MB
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
                  <Tooltip label={ui("Remove")}>
                    <Button
                      type="button"
                      aria-label={ui("Remove")}
                      variant="ghost"
                      onClick={() => pick(undefined)}
                    >
                      <Trash2 size={18} />
                    </Button>
                  </Tooltip>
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
              disabled={
                !dirty ||
                busy ||
                reading ||
                expired ||
                blocked ||
                (!!certificate && !receipt)
              }
              busy={busy && !tick.success}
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
  const primaryTick = useSuccess();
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
      await primaryTick.complete();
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
            <AnimatedButton
              busy={busy && !primaryTick.success}
              success={primaryTick.success}
              onClick={setPrimary}
            >
              {ui("Set primary")}
            </AnimatedButton>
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
