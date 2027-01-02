"use client";
import { importIssue, explanation } from "@/app/errors";
import { UploadProgress } from "../upload-progress";
import { LoadingLayout } from "@/app/loading-layout";

import { confirmAction } from "@/app/confirmation";
import { useCopy, useIndia } from "@/i18n/copy";

import {
  AnimatedButton,
  useSuccess,
  shakeOnError,
} from "../../../action-motion";
import { usePreview } from "../uploads";
import Image from "next/image";
import { useEffect, useState, useRef } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  UploadCloud,
  Download,
  RefreshCw,
  Clock3,
  ArrowLeft,
} from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import type { ImportJob, Mode } from "../../../../../../packages/types/imports";
import {
  Title,
  useOwner,
  useResource,
  control,
  message,
  refreshDashboard,
} from "../controls";
import dynamic from "next/dynamic";
import { useImportFeedback } from "../../../feedback";
const Review = dynamic(() => import("./review").then((m) => m.Review), {
  loading: () => <LoadingLayout path="import" />,
});
import { modes, ModeGuide } from "./guidance";
const ongoing = ["UPLOADED", "PROCESSING", "APPLYING"];
const label = (s: string) =>
  s === "APPROVED"
    ? "Ready to import"
    : s === "REVIEW_REQUIRED"
      ? "Review medicines"
      : s.replaceAll("_", " ").toLowerCase();
function DownloadFile({
  path,
  name,
  title,
}: {
  path: string;
  name: string;
  title: string;
}) {
  const ui = useCopy();

  const { request } = useOwner();
  const [error, fail] = useState("");
  const [busy, work] = useState(false);
  const { success, mark } = useSuccess();
  async function get(target: HTMLButtonElement) {
    work(true);
    mark(false);
    fail("");
    try {
      const file = await request<Blob>("imports/" + path, "GET", undefined, {
        binary: true,
      });
      const url = URL.createObjectURL(file),
        a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      mark();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      fail(message(e));
      shakeOnError(target);
    } finally {
      work(false);
    }
  }
  return (
    <span>
      <AnimatedButton
        plain
        busy={busy}
        success={success}
        onClick={(e) => void get(e.currentTarget)}
        className="font-semibold text-sm hover:underline py-2"
      >
        <Download size={15} className="inline" /> {ui(title)}
      </AnimatedButton>
      {error && <span role="alert">{ui(error)}</span>}
    </span>
  );
}
function Guide() {
  const ui = useCopy();

  return (
    <details className="rounded-xl bg-muted px-4 py-3 text-sm">
      <summary className="font-semibold cursor-pointer">
        {ui("Field guide & import rules")}
      </summary>
      <ul className="list-disc pl-5 grid gap-2 mt-3">
        <li>
          {ui(
            "Use one header row and one medicine or batch per line. Match by exact SKU or unique name. Make existing inventory private first.",
          )}
        </li>
        <li>
          {ui(
            "New medicines need name or brand, generic or composition, manufacturer, category, form, packaging and base unit. Use ingredient | strength | unit per composition line, or supply a generic and strength separately.",
          )}
        </li>
        <li>
          {ui(
            "Use Tablet, Capsule, Syrup, Injection, Cream, Ointment, Drops, Inhaler or Other. Specify a matching base unit such as TABLET or BOTTLE. Strip size is units per strip. Box size is strips per box, or units without strips.",
          )}
        </li>
        <li>
          {ui(
            "Enter whole quantities in base units unless unit is STRIP or BOX. A batch number enables permanent batch tracking on creation. Supply YYYY-MM or YYYY-MM-DD expiry. Receipt defaults to today in India.",
          )}
        </li>
        <li>
          {ui(
            "Prices are INR per base unit for new inventory or batches. Catalogue updates retain blank fields. Exclude unrelated columns in mapping.",
          )}
        </li>
        <li>
          {ui(
            "Add stock increases the current quantity. Correct stock sets it to your physical count and can reduce stock. Check all rows before importing.",
          )}
        </li>
      </ul>
    </details>
  );
}
export default function SmartImport() {
  const ui = useCopy();
  const india = useIndia();

  const { request } = useOwner();
  const fileInput = useRef<HTMLInputElement>(null);
  const [started, start] = useState("");
  const [id, open] = useState(""),
    [mode, choose] = useState<Mode>("CREATE"),
    [file, set] = useState<File>(),
    [drag, hover] = useState(false),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [page, turn] = useState(1);
  const history = useResource<ImportJob[]>(
    "imports?page=" + page + "&limit=10",
  );
  const cancel = useRef<AbortController | null>(null);
  const [percent, progress] = useState<number>();
  const [notice, notify] = useState("");
  const preview = usePreview(
    file && file.size <= 5242880 && /^image\/(png|jpeg|webp)$/.test(file.type)
      ? file
      : undefined,
  );
  async function upload(target: HTMLButtonElement) {
    if (!file || busy || cancel.current) return;
    const controller = new AbortController();
    cancel.current = controller;
    fail("");
    work(true);
    try {
      if (file.size > 5242880 || !file.size)
        throw Error("Choose a nonempty file up to 5 MB.");
      const form = new FormData();
      form.append("file", file);
      const submit = (repeatOf?: string) =>
        request<{ id: string; duplicate?: string; canRepeat?: boolean }>(
          "imports/upload/" + mode,
          "POST",
          form,
          { repeatOf, onProgress: progress, signal: controller.signal },
        );
      let result = await submit();
      progress(undefined);
      if (
        result.canRepeat &&
        (await confirmAction(
          india.hindi
            ? "यह फ़ाइल पहले लागू हुई है। नया स्टॉक लेनदेन शुरू करें? पिछला परिणाम देखने के लिए रद्द करें।"
            : "This file was already applied. Start a separate stock operation for a new receipt or count? Cancel to see the previous result.",
        ))
      ) {
        result = await submit(result.id);
      }
      notify(
        result.duplicate
          ? india.hindi
            ? "यह फ़ाइल पहले अपलोड हुई थी। मौजूदा आयात दिखाया गया है।"
            : "File already uploaded. Showing the existing import."
          : india.hindi
            ? "अपलोड पूरा हुआ।"
            : "Upload verified.",
      );
      set(undefined);
      start(result.duplicate ? "" : result.id);
      open(result.id);
    } catch (e) {
      shakeOnError(target);
      fail(message(e));
    } finally {
      cancel.current = null;
      progress(undefined);
      work(false);
    }
  }
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-5 min-w-0">
        <Title
          title={ui("Upload Medicine List")}
          subtitle={ui(
            "1. Upload a file · 2. Review medicines · 3. Import medicines",
          )}
        >
          {id && (
            <Button
              variant="ghost"
              onClick={() => {
                notify("");
                start("");
                open("");
                history.reload();
              }}
            >
              <ArrowLeft size={16} />
              {ui("All imports")}
            </Button>
          )}
        </Title>
        {id && notice && (
          <p role="status">
            {notice}{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                start("");
                open("");
                notify("");
                history.reload();
                requestAnimationFrame(() =>
                  document.getElementById("import-history")?.focus(),
                );
              }}
            >
              {india.hindi ? "आयात इतिहास देखें" : "View Import History"}
            </button>
          </p>
        )}
        {id ? (
          <Detail
            started={started === id}
            key={id}
            id={id}
            retry={(mode) => {
              choose(mode);
              set(undefined);
              notify("");
              start("");
              open("");
              history.reload();
            }}
          />
        ) : (
          <>
            <Card className="grid gap-5 p-5 sm:p-7 min-w-0">
              <div className="flex flex-wrap items-center gap-4">
                <h2 className="font-bold text-lg mr-auto">{ui("1. Upload")}</h2>
                <DownloadFile
                  path={"template/xlsx?mode=" + mode}
                  name={"sample-" + mode + ".xlsx"}
                  title="Download Sample Excel Template"
                />
                {["xlsx", "csv"].map((fmt) => (
                  <DownloadFile
                    key={fmt}
                    path={"template/" + fmt + "?mode=" + mode + "&blank=1"}
                    name={"inventory-" + mode + "." + fmt}
                    title={fmt.toUpperCase() + ui(" template")}
                  />
                ))}
              </div>
              <fieldset disabled={busy} className="grid gap-4 min-w-0">
                <label className="text-sm font-semibold">
                  {ui("Import mode")}
                  <select
                    className={control}
                    value={mode}
                    onChange={(e) => choose(e.target.value as Mode)}
                  >
                    {Object.entries(modes).map(([v, title]) => (
                      <option key={v} value={v}>
                        {ui(title)}
                      </option>
                    ))}
                  </select>
                </label>
                <ModeGuide mode={mode} />
                <p className="text-sm text-secondary">
                  {ui(
                    "Replace all sample rows. * marks required fields for the example. Other fields are optional or depend on batch tracking. Use one visible sheet, plain values and no merged cells.",
                  )}
                </p>
                <label
                  className={
                    "relative grid justify-items-center text-center gap-2 rounded-2xl p-7 border-2 border-dashed cursor-pointer focus-within:ring-2 " +
                    (drag ? "border-primary bg-muted" : "bg-background")
                  }
                  onDragOver={(e) => {
                    e.preventDefault();
                    hover(true);
                  }}
                  onDragLeave={() => hover(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    hover(false);
                    if (!busy) set(e.dataTransfer.files[0]);
                  }}
                >
                  <input
                    ref={fileInput}
                    className="sr-only"
                    type="file"
                    accept=".xlsx,.csv,.png,.jpg,.jpeg,.webp,.pdf"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        set(e.target.files[0]);
                        fail("");
                        e.target.value = "";
                      }
                    }}
                  />
                  <span className="p-4 bg-card shadow-sm rounded-2xl">
                    <UploadCloud size={28} />
                  </span>
                  <strong className="wrap-anywhere">
                    {file?.name ||
                      ui("Drop your stock sheet here or choose a file")}
                  </strong>
                  <span className="text-sm text-secondary">
                    {ui(
                      "XLSX, CSV, JPG, PNG, WebP or scanned PDF · 5 MB · 100 rows · 5 PDF pages",
                    )}
                  </span>
                  <span className="text-xs text-secondary">
                    {ui(
                      "Use English printed scans. Avoid patient data. Complete review within 24 hours.",
                    )}
                  </span>
                </label>
                <label className="grid gap-2 text-sm font-semibold md:hidden">
                  {ui("Photograph stock sheet")}
                  <input
                    className="min-h-12 max-w-full p-2 rounded-xl border"
                    type="file"
                    capture="environment"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        set(e.target.files[0]);
                        fail("");
                        e.target.value = "";
                      }
                    }}
                  />
                </label>
                {preview && (
                  <Image
                    unoptimized
                    src={preview}
                    width={160}
                    height={110}
                    alt={file?.name ?? ""}
                    className="object-contain max-h-32"
                  />
                )}
                <Guide />
                {error && (
                  <p role="alert">
                    {ui(error)}{" "}
                    <button
                      className="underline font-semibold"
                      type="button"
                      onClick={() => fileInput.current?.click()}
                    >
                      {india.hindi ? "दूसरी फ़ाइल चुनें" : "Choose Another File"}
                    </button>
                  </p>
                )}
                <AnimatedButton
                  busy={busy}
                  success={false}
                  disabled={!file}
                  onClick={(e) => void upload(e.currentTarget)}
                >
                  {error ? ui("Retry") : ui("Upload & extract")}
                </AnimatedButton>
              </fieldset>
              <UploadProgress
                value={percent}
                cancel={() => cancel.current?.abort()}
              />
            </Card>
            <Card className="p-5 min-w-0">
              <div className="flex items-center gap-2">
                <Clock3 size={18} />
                <h2
                  id="import-history"
                  tabIndex={-1}
                  className="mr-auto font-bold"
                >
                  {ui("Import history")}
                </h2>
                <Button variant="ghost" onClick={history.reload}>
                  <RefreshCw size={16} />
                  {ui("Refresh")}
                </Button>
              </div>
              {history.value ? (
                history.value.length ? (
                  history.value.map((j) => (
                    <button
                      key={j.id}
                      className="flex w-full flex-wrap items-center gap-3 p-3 text-left border-t hover:bg-muted rounded-lg"
                      onClick={() => open(j.id)}
                    >
                      <span className="uppercase text-xs font-bold rounded-lg bg-muted p-2">
                        {j.fileType}
                      </span>
                      <span className="mr-auto">
                        <strong>{ui(modes[j.importMode])}</strong>
                        <span className="block text-xs text-secondary">
                          {india.date(j.createdAt)} · {j.applied}{" "}
                          {ui("applied")}
                        </span>
                      </span>
                      <span className="capitalize text-sm font-semibold">
                        {ui(label(j.status))} →
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-secondary py-4">
                    {ui("No imports on this page.")}
                  </p>
                )
              ) : (
                history.pending
              )}
              <div className="flex gap-2 items-center mt-3">
                <Button
                  variant="ghost"
                  disabled={page === 1}
                  onClick={() => turn(page - 1)}
                >
                  {ui("Previous")}
                </Button>
                {page}
                <Button
                  variant="ghost"
                  disabled={history.value?.length !== 10}
                  onClick={() => turn(page + 1)}
                >
                  {ui("Next")}
                </Button>
              </div>
            </Card>
          </>
        )}
      </div>
    </MotionConfig>
  );
}
function Detail({
  id,
  retry,
  started,
}: {
  id: string;
  started: boolean;
  retry: (mode: Mode) => void;
}) {
  const ui = useCopy();

  const { request, base, data: owner } = useOwner(),
    [job, set] = useState<ImportJob>(),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [tick, refresh] = useState(0);
  const path = "imports/" + id;
  const expectCompletion = useImportFeedback(
    id,
    job?.status,
    !!job && ongoing.includes(job.status),
    job
      ? ui(job.status === "COMPLETED" ? "Import complete" : label(job.status))
      : "",
    started,
  );
  useEffect(() => {
    if (busy) return;
    let live = true,
      timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const next = await request<ImportJob>(path);
        if (!live) return;
        set(next);
        if (ongoing.includes(next.status)) timer = setTimeout(load, 2500);
        else if (next.applied) refreshDashboard();
      } catch (e) {
        if (live) fail(message(e));
      }
    }
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [path, request, tick, busy]);
  async function send(action: string, data: object = {}) {
    if (!job) return false;
    work(true);
    fail("");
    try {
      if (action === "import") {
        let revision = job.revision;
        if (job.status === "REVIEW_REQUIRED") {
          await request(path + "/approve", "POST", {
            revision,
            confirm: true,
            reconcile: job.importMode === "RECONCILE",
          });
          // Only the immediately following revision belongs to this reviewed selection.
          revision++;
        } else if (job.status !== "APPROVED") return false;
        await request(path + "/apply", "POST", { revision });
        expectCompletion();
      } else
        await request(
          path + "/" + action,
          action === "mapping" || action.startsWith("rows/") ? "PATCH" : "POST",
          { revision: job.revision, ...data },
        );
      set(undefined);
      refresh((n) => n + 1);
      return true;
    } catch (e) {
      if (action === "import") refresh((n) => n + 1);
      fail(message(e));
      return false;
    } finally {
      work(false);
    }
  }
  const posting =
    job &&
    (job.phase === "Application" ||
      job.processedRows > 0 ||
      job.status === "APPLYING");
  const review = job && ["REVIEW_REQUIRED", "APPROVED"].includes(job.status);
  return (
    <div className="grid gap-4 min-w-0">
      {error && (
        <div role="alert">
          {ui(error)}{" "}
          <button
            className="underline"
            onClick={() => {
              fail("");
              refresh((n) => n + 1);
            }}
          >
            {ui("Refresh import")}
          </button>
        </div>
      )}
      {!job && !error && <LoadingLayout path="import/detail" />}
      {job && (
        <>
          <Card className="p-5 grid gap-4">
            <div className="flex gap-3 flex-wrap items-center">
              <h2 data-import-stage="" className="font-bold mr-auto">
                {ui(modes[job.importMode])}
              </h2>
              <span
                role="status"
                className="rounded-full text-sm font-semibold bg-muted px-3 py-1.5 capitalize"
              >
                {ui(label(job.status))}
              </span>
            </div>

            {ongoing.includes(job.status) && (
              <>
                <div
                  className="rounded-full bg-muted h-2 overflow-hidden"
                  role="progressbar"
                  aria-label={ui("Import progress")}
                  aria-valuenow={job.progress}
                >
                  <motion.div
                    className="h-full bg-primary"
                    animate={{ width: job.progress + "%" }}
                  />
                </div>
                <p>
                  {job.progress}% ·{" "}
                  {job.status === "APPLYING"
                    ? job.processedRows +
                      ui(" of ") +
                      job.totalRows +
                      ui(" processed")
                    : ui(job.phase || label(job.status))}
                </p>
              </>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                ["Total", job.totalRows],
                [
                  "Processed",
                  posting
                    ? job.processedRows
                    : (job.checkedRows ?? job.totalRows),
                ],
                [
                  posting ? "Applied" : "Validated",
                  posting ? job.applied : job.validRows,
                ],
                [
                  posting ? "Failed" : "Invalid",
                  posting ? (job.failedRows ?? 0) : job.invalidRows,
                ],
                ["Skipped", job.skippedRows ?? 0],
              ].map(([title, n]) => (
                <div className="bg-muted rounded-xl p-3" key={title}>
                  <span className="text-xs text-secondary">{ui(title)}</span>
                  <strong className="block text-xl">{n}</strong>
                </div>
              ))}
            </div>
            {job.failure && (
              <p role="alert">
                {job.phase === "Application" || job.applied
                  ? importIssue(job.failureField, job.failure)
                  : explanation("EXTRACT")}
              </p>
            )}
            {!!job.issues?.length && (
              <details className="bg-muted rounded-xl p-3 text-sm">
                <summary className="cursor-pointer font-semibold">
                  {ui("Error details")} ({job.issues.length})
                </summary>
                {job.issues.map((r) => (
                  <p key={r.rowNumber} className="mt-3 wrap-anywhere">
                    <strong>
                      {ui("Row")} {r.rowNumber}
                    </strong>{" "}
                    {importIssue(r.field, r.errorMessage)}
                  </p>
                ))}
              </details>
            )}
            {job.status === "COMPLETED" && (
              <p role="status">{ui("Inventory updated successfully.")}</p>
            )}
            {job.status === "FAILED" && !job.applied && (
              <Button variant="ghost" onClick={() => retry(job.importMode)}>
                {ui("Retry with a corrected file")}
              </Button>
            )}
            {!!job.applied &&
              ["COMPLETED", "PARTIALLY_COMPLETED"].includes(job.status) &&
              owner.role === "PHARMACY_OWNER" && (
                <a
                  className="font-semibold text-primary underline"
                  href={base + "/website-preview?display=medicines#medicines"}
                >
                  {ui("Manage public visibility")}
                </a>
              )}
            {job.status === "PARTIALLY_COMPLETED" && (
              <p role="alert">
                {job.validRows - job.applied}{" "}
                {ui(
                  "rows were not imported. Check the report and stock history before retrying those rows.",
                )}
              </p>
            )}
            <div className="flex gap-3 flex-wrap items-center">
              <DownloadFile
                path={id + "/report"}
                name="import-errors.csv"
                title={ui("Error report")}
              />
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => refresh((n) => n + 1)}
              >
                {ui("Refresh")}
              </Button>
              {(review || ["UPLOADED", "PROCESSING"].includes(job.status)) && (
                <Button
                  className="ml-auto"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    confirmAction(
                      ui("Cancel this import and discard its staged data?"),
                      {
                        hold: true,
                        label: ui("Cancel import"),
                        run: () => send("cancel"),
                      },
                    )
                  }
                >
                  {ui("Cancel import")}
                </Button>
              )}
            </div>
          </Card>
          {review && (
            <>
              <Guide />
              <Review key={job.revision} job={job} busy={busy} send={send} />
            </>
          )}
        </>
      )}
    </div>
  );
}
