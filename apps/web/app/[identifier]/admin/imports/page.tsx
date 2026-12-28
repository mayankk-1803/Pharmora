"use client";
import { useEffect, useState } from "react";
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
import { Review } from "./review";
const modes: Record<Mode, string> = {
  CREATE: "Create medicines & opening stock",
  UPDATE: "Update catalogue details",
  ADD: "Add to existing stock",
  BATCH: "Create batches",
  RECONCILE: "Reconcile physical counts",
};
const ongoing = ["UPLOADED", "PROCESSING", "APPLYING"];
const label = (s: string) => s.replaceAll("_", " ").toLowerCase();
function DownloadFile({
  path,
  name,
  title,
}: {
  path: string;
  name: string;
  title: string;
}) {
  const { request } = useOwner();
  const [error, fail] = useState("");
  async function get() {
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
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      fail(message(e));
    }
  }
  return (
    <span>
      <button
        onClick={() => void get()}
        className="font-semibold text-sm hover:underline py-2"
      >
        <Download size={15} className="inline" /> {title}
      </button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}
function Guide() {
  return (
    <details className="rounded-xl bg-muted px-4 py-3 text-sm">
      <summary className="font-semibold cursor-pointer">
        Field guide & import rules
      </summary>
      <ul className="list-disc pl-5 grid gap-2 mt-3">
        <li>
          Use one header row and one medicine or batch per line. Match by exact
          SKU or unique name. Make existing inventory private first.
        </li>
        <li>
          New medicines need name or brand, generic or composition,
          manufacturer, category, form, packaging and base unit. Use ingredient
          | strength | unit per composition line, or supply a generic and
          strength separately.
        </li>
        <li>
          Use Tablet, Capsule, Syrup, Injection, Cream, Ointment, Drops, Inhaler
          or Other. Specify a matching base unit such as TABLET or BOTTLE. Strip
          size is units per strip. Box size is strips per box, or units without
          strips.
        </li>
        <li>
          Enter whole quantities in base units unless unit is STRIP or BOX. A
          batch number enables permanent batch tracking on creation. Supply
          YYYY-MM or YYYY-MM-DD expiry. Receipt defaults to today in India.
        </li>
        <li>
          Prices are INR per base unit for new inventory or batches. Catalogue
          updates retain blank fields. Exclude unrelated columns in mapping.
        </li>
        <li>
          Add increases stock. Reconcile uses the submitted physical count as
          the target and posts the difference. No rows apply until you approve
          and then apply.
        </li>
      </ul>
    </details>
  );
}
export default function SmartImport() {
  const { request } = useOwner();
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
  async function upload() {
    if (!file) return;
    fail("");
    work(true);
    try {
      if (file.size > 5242880 || !file.size)
        throw Error("Choose a nonempty file up to 5 MB.");
      const form = new FormData();
      form.append("file", file);
      const result = await request<{ id: string }>(
        "imports/upload/" + mode,
        "POST",
        form,
      );
      set(undefined);
      open(result.id);
    } catch (e) {
      fail(message(e));
    } finally {
      work(false);
    }
  }
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-5 min-w-0">
        <Title
          title="Smart Import"
          subtitle="Private inventory workspace · Review every change before posting."
        >
          {id && (
            <Button
              variant="ghost"
              onClick={() => {
                open("");
                history.reload();
              }}
            >
              <ArrowLeft size={16} />
              All imports
            </Button>
          )}
        </Title>
        {id ? (
          <Detail key={id} id={id} />
        ) : (
          <>
            <Card className="grid gap-5 p-5 sm:p-7 min-w-0">
              <div className="flex flex-wrap items-center gap-4">
                <h2 className="font-bold text-lg mr-auto">Start an import</h2>
                {["xlsx", "csv"].map((fmt) => (
                  <DownloadFile
                    key={fmt}
                    path={"template/" + fmt}
                    name={"inventory." + fmt}
                    title={fmt.toUpperCase() + " template"}
                  />
                ))}
              </div>
              <fieldset disabled={busy} className="grid gap-4 min-w-0">
                <label className="text-sm font-semibold">
                  Import mode
                  <select
                    className={control}
                    value={mode}
                    onChange={(e) => choose(e.target.value as Mode)}
                  >
                    {Object.entries(modes).map(([v, title]) => (
                      <option key={v} value={v}>
                        {title}
                      </option>
                    ))}
                  </select>
                </label>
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
                    className="sr-only"
                    type="file"
                    accept=".xlsx,.csv,.png,.jpg,.jpeg,.webp,.pdf"
                    onChange={(e) => set(e.target.files?.[0])}
                  />
                  <span className="p-4 bg-card shadow-sm rounded-2xl">
                    <UploadCloud size={28} />
                  </span>
                  <strong className="wrap-anywhere">
                    {file?.name ||
                      "Drop your stock sheet here or choose a file"}
                  </strong>
                  <span className="text-sm text-secondary">
                    XLSX, CSV, JPG, PNG, WebP or scanned PDF · 5 MB · 100 rows ·
                    5 PDF pages
                  </span>
                  <span className="text-xs text-secondary">
                    Use English printed scans. Avoid patient data. Complete
                    review within 24 hours.
                  </span>
                </label>
                <Guide />
                {error && <p role="alert">{error}</p>}
                <Button disabled={!file || busy} onClick={() => void upload()}>
                  {busy ? "Uploading…" : "Upload & extract"}
                </Button>
              </fieldset>
            </Card>
            <Card className="p-5 min-w-0">
              <div className="flex items-center gap-2">
                <Clock3 size={18} />
                <h2 className="mr-auto font-bold">Import history</h2>
                <Button variant="ghost" onClick={history.reload}>
                  <RefreshCw size={16} />
                  Refresh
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
                        <strong>{modes[j.importMode]}</strong>
                        <span className="block text-xs text-secondary">
                          {new Date(j.createdAt).toLocaleString("en-IN")} ·{" "}
                          {j.applied} applied
                        </span>
                      </span>
                      <span className="capitalize text-sm font-semibold">
                        {label(j.status)} →
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-secondary py-4">
                    No imports on this page.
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
                  Previous
                </Button>
                {page}
                <Button
                  variant="ghost"
                  disabled={history.value?.length !== 10}
                  onClick={() => turn(page + 1)}
                >
                  Next
                </Button>
              </div>
            </Card>
          </>
        )}
      </div>
    </MotionConfig>
  );
}
function Detail({ id }: { id: string }) {
  const { request } = useOwner(),
    [job, set] = useState<ImportJob>(),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [tick, refresh] = useState(0);
  const path = "imports/" + id;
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
      await request(
        path + "/" + action,
        action === "mapping" || action.startsWith("rows/") ? "PATCH" : "POST",
        { revision: job.revision, ...data },
      );
      set(undefined);
      refresh((n) => n + 1);
      return true;
    } catch (e) {
      fail(message(e));
      return false;
    } finally {
      work(false);
    }
  }
  const review = job && ["REVIEW_REQUIRED", "APPROVED"].includes(job.status);
  return (
    <div className="grid gap-4 min-w-0">
      {error && (
        <div role="alert">
          {error}{" "}
          <button
            className="underline"
            onClick={() => {
              fail("");
              refresh((n) => n + 1);
            }}
          >
            Refresh import
          </button>
        </div>
      )}
      {!job && !error && <p role="status">Loading import…</p>}
      {job && (
        <>
          <Card className="p-5 grid gap-4">
            <div className="flex gap-3 flex-wrap items-center">
              <h2 className="font-bold mr-auto">{modes[job.importMode]}</h2>
              <span
                role="status"
                className="rounded-full text-sm font-semibold bg-muted px-3 py-1.5 capitalize"
              >
                {label(job.status)}
              </span>
            </div>
            {ongoing.includes(job.status) ? (
              <>
                <div
                  className="rounded-full bg-muted h-2 overflow-hidden"
                  role="progressbar"
                  aria-label="Import progress"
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
                    ? job.processedRows + " of " + job.totalRows + " processed"
                    : "Extracting and validating records"}
                </p>
              </>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  ["Total", job.totalRows],
                  ["Validated", job.validRows],
                  ["Invalid", job.invalidRows],
                  ["Applied", job.applied],
                ].map(([title, n]) => (
                  <div className="bg-muted rounded-xl p-3" key={title}>
                    <span className="text-xs text-secondary">{title}</span>
                    <strong className="block text-xl">{n}</strong>
                  </div>
                ))}
              </div>
            )}
            {job.failure && <p role="alert">{job.failure}</p>}
            {job.status === "PARTIALLY_COMPLETED" && (
              <p role="alert">
                {job.validRows - job.applied} approved rows were not applied.
                Review the report and stock history before importing only
                outstanding rows.
              </p>
            )}
            <div className="flex gap-3 flex-wrap items-center">
              <DownloadFile
                path={id + "/report"}
                name="import-errors.csv"
                title="Error report"
              />
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => refresh((n) => n + 1)}
              >
                Refresh
              </Button>
              {(review || ["UPLOADED", "PROCESSING"].includes(job.status)) && (
                <Button
                  className="ml-auto"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm("Cancel this import and discard its staged data?")
                    )
                      void send("cancel");
                  }}
                >
                  Cancel import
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
