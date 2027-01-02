"use client";
import { importIssue } from "@/app/errors";

import { confirmAction } from "@/app/confirmation";
import { useLocale } from "next-intl";
import { useCopy } from "@/i18n/copy";

import { Fragment, useState, useRef } from "react";
import { Button, Card } from "@pharmora/ui";
import { ChevronDown, Pencil, AlertTriangle } from "lucide-react";
import type {
  Preview,
  ImportJob,
  Values,
} from "../../../../../../packages/types/imports";
import { modes, useGuide } from "./guidance";
import { useDirty, control, useResource, useOwner, message } from "../controls";

type Props = {
  job: ImportJob;
  send: (action: string, data?: object) => Promise<boolean>;
  busy: boolean;
};
export function Review(props: Props) {
  const ui = useCopy();

  const { value, pending } = useResource<Preview>(
    "imports/" + props.job.id + "/preview",
  );
  if (!value) return pending;
  if (value.revision !== props.job.revision)
    return (
      <p role="alert">
        {ui("Review changed in another session. Refresh this import.")}
      </p>
    );
  return <Rows {...props} data={value} />;
}
function Rows({ job, send, busy, data }: Props & { data: Preview }) {
  const ui = useCopy();

  const { request, profile, base } = useOwner();
  const hi = useLocale() === "hi";
  const [source, selectSource] = useState("CSV/XLSX"),
    [notice, report] = useState("");
  async function mappingProfile(save: boolean) {
    try {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(data.headers)),
      );
      const key = [
        "pharmora.mapping.v1",
        profile.id,
        base,
        job.importMode,
        source,
        Array.from(new Uint8Array(digest)).join("-"),
      ].join(":");
      if (save) {
        localStorage.setItem(
          key,
          JSON.stringify({ mapping, at: new Date().toISOString() }),
        );
        report(ui("Saved"));
        return;
      }
      const raw = localStorage.getItem(key);
      if (!raw) {
        report(ui("No records found"));
        return;
      }
      const saved = JSON.parse(raw);
      if (
        !saved.mapping ||
        !Object.entries(saved.mapping).every(
          ([field, n]) =>
            data.fields.includes(field) &&
            typeof n === "number" &&
            Number.isInteger(n) &&
            n >= 0 &&
            n < data.headers.length,
        )
      )
        throw Error();
      map(saved.mapping);
      report(
        ui("Validate mapping") +
          " · " +
          new Date(saved.at).toLocaleDateString(),
      );
    } catch {
      report(hi ? "मैपिंग उपलब्ध नहीं है" : "Mapping unavailable");
    }
  }
  const { description } = useGuide(job.importMode);
  const editor = useRef<HTMLHeadingElement>(null);
  const [mapping, map] = useState(data.mapping),
    [editing, edit] = useState(-1),
    [values, set] = useState<Values>({}),
    [submitting, posting] = useState(false);
  const approved = job.status === "APPROVED",
    reconcile = job.importMode === "RECONCILE";
  const changed = JSON.stringify(mapping) !== JSON.stringify(data.mapping);
  useDirty(changed || editing >= 0);
  const duplicates = data.rows.filter(
    (r) =>
      !r.skip &&
      (r.field === "duplicate" || /duplicate|same target/i.test(r.error ?? "")),
  ).length;
  const locked = submitting || busy || editing >= 0 || changed;
  const excluded = data.rows.filter((r) => r.skip).length;
  return (
    <div className="grid min-w-0 gap-4">
      {!approved && (
        <Card className="p-5 min-w-0">
          {data.headers.some((_, i) => !Object.values(mapping).includes(i)) && (
            <p className="text-sm wrap-anywhere">
              {ui("Unmapped columns")} ·{" "}
              {data.headers
                .filter((_, i) => !Object.values(mapping).includes(i))
                .join(", ")}
            </p>
          )}
          <details open={changed || !Object.keys(data.mapping).length}>
            <summary className="font-semibold cursor-pointer">
              {ui("Column mapping ·")} {Object.keys(mapping).length}{" "}
              {ui("matched")} <ChevronDown className="inline" size={16} />
            </summary>
            <p className="text-sm text-secondary my-3">
              {ui(
                "Match fields to the original columns. Remapping replaces manual edits and exclusions. Each column can be used once.",
              )}
            </p>
            <fieldset
              disabled={busy || editing >= 0}
              className="flex gap-2 flex-wrap mb-3"
            >
              <legend>
                {hi
                  ? "इस डिवाइस पर फ़ाइल का स्रोत"
                  : "File source on this device"}
              </legend>
              <select
                className={control}
                aria-label={hi ? "स्रोत" : "Source"}
                value={source}
                onChange={(e) => {
                  selectSource(e.target.value);
                  report("");
                }}
              >
                {["CSV/XLSX", "Marg ERP", "GoFrugal", "RetailGraph"].map(
                  (v) => (
                    <option key={v}>{v}</option>
                  ),
                )}
              </select>
              <Button
                type="button"
                disabled={changed || !Object.keys(mapping).length}
                onClick={() => void mappingProfile(true)}
              >
                {hi ? "मैपिंग सहेजें" : "Save mapping"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => void mappingProfile(false)}
              >
                {hi ? "मैपिंग लोड करें" : "Load mapping"}
              </Button>
              <span role="status">{notice}</span>
            </fieldset>
            <fieldset
              disabled={busy || editing >= 0}
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-w-0"
            >
              {data.fields.map((field) => (
                <label key={field} className="text-sm min-w-0 font-medium">
                  {ui(field)}
                  <select
                    className={control}
                    value={mapping[field] ?? ""}
                    onChange={(e) => {
                      const next = { ...mapping };
                      if (e.target.value === "") delete next[field];
                      else next[field] = Number(e.target.value);
                      map(next);
                    }}
                  >
                    <option value="">{ui("Ignore")}</option>
                    {data.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {i + 1}. {h} · {data.rows[0]?.cells[i]?.slice(0, 35)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </fieldset>
            <div className="flex gap-2 flex-wrap mt-4">
              <Button
                disabled={!changed || busy}
                onClick={async () => {
                  if (
                    await confirmAction(
                      ui("Rebuild all rows from the original columns?"),
                    )
                  )
                    void send("mapping", { mapping });
                }}
              >
                {ui("Validate mapping")}
              </Button>
              <Button
                variant="ghost"
                disabled={busy || !changed}
                onClick={() => map(data.mapping)}
              >
                {ui("Undo mapping")}
              </Button>
            </div>
          </details>
        </Card>
      )}
      <Card className="min-w-0 overflow-hidden">
        <div className="p-5 flex items-center justify-between flex-wrap gap-3">
          <h2 className="font-bold">{ui("2. Review")}</h2>
          <span className="text-sm text-secondary">
            {job.validRows} {ui("ready ·")} {job.invalidRows} {ui("invalid ·")}{" "}
            {excluded} {ui("excluded")} · {duplicates} {ui("duplicates")}
          </span>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-label={ui("Inventory rows")}
          className="min-w-0 max-w-full overflow-auto overscroll-contain max-h-[58dvh]"
        >
          <table className="w-full min-w-[46rem] text-sm text-left">
            <thead className="sticky top-0 bg-muted">
              <tr>
                {["Row", "Medicine & source", "Proposed change", "Review"].map(
                  (h) => (
                    <th key={h} className="p-3">
                      {ui(h)}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, i) => (
                <Fragment key={i}>
                  <tr className="border-t align-top">
                    <td className="p-3 tabular-nums">
                      {row.sourceRow ?? i + 1}
                      {row.confidence != null && (
                        <div className="mt-2 text-xs text-amber-800 dark:text-amber-300 whitespace-nowrap">
                          {ui("OCR")} {row.confidence}%
                        </div>
                      )}
                    </td>
                    <td className="p-3 min-w-44 max-w-72 wrap-anywhere">
                      <strong>
                        {row.values.name ||
                          row.values.brand ||
                          row.values.sku ||
                          ui("Unmatched")}
                      </strong>
                      <details className="mt-1">
                        <summary className="text-secondary cursor-pointer">
                          {ui("All values")}
                        </summary>
                        {Object.entries(row.values).map(
                          ([k, v]) =>
                            v && (
                              <p key={k} className="whitespace-pre-line">
                                <b>
                                  {ui(k) === k
                                    ? k
                                        .replace(
                                          /[A-Z]/g,
                                          (c) => " " + c.toLowerCase(),
                                        )
                                        .replace(/^./, (c) => c.toUpperCase())
                                    : ui(k)}
                                </b>{" "}
                                {v}
                              </p>
                            ),
                        )}
                        <p className="text-secondary mt-2">
                          {ui("Source ·")} {row.cells.join(" / ")}
                        </p>
                      </details>
                    </td>
                    <td className="p-3 min-w-56 max-w-md wrap-anywhere">
                      {row.skip ? (
                        ui("Excluded")
                      ) : row.error ? (
                        <span className="text-red-700 dark:text-red-300">
                          <AlertTriangle size={15} className="inline" />{" "}
                          {importIssue(row.field, row.error)}
                        </span>
                      ) : (
                        row.proposal?.replace(
                          /^(Create private tracked medicine|Create private untracked medicine|Create batch|Reconcile physical count|Add stock|Update)\b/,
                          (prefix) => ui(prefix),
                        )
                      )}
                    </td>
                    <td className="p-3">
                      {!approved ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="p-2 rounded-lg bg-muted font-medium"
                            disabled={locked}
                            onClick={() => {
                              edit(i);
                              set(row.values);

                              requestAnimationFrame(() =>
                                editor.current?.focus(),
                              );
                            }}
                          >
                            <Pencil size={14} className="inline" /> {ui("Edit")}
                          </button>
                          <button
                            className="p-2 underline"
                            disabled={locked}
                            onClick={() =>
                              void send("rows/" + (i + 1), {
                                values: row.values,
                                skip: !row.skip,
                              })
                            }
                          >
                            {row.skip ? ui("Restore") : ui("Exclude")}
                          </button>
                        </div>
                      ) : row.skip ? (
                        ui("Excluded")
                      ) : (
                        ui("Ready to import")
                      )}
                    </td>
                  </tr>{" "}
                  {editing === i && (
                    <tr>
                      <td colSpan={4} className="p-2">
                        <Card className="p-4 sticky left-0 w-[min(40rem,calc(100vw-6rem))]">
                          <h3 ref={editor} tabIndex={-1} className="font-bold">
                            {ui("Correct row")} {editing + 1}
                          </h3>
                          <p className="my-3 text-sm wrap-anywhere">
                            {ui("Original ·")}{" "}
                            {data.rows[editing].cells.join(" / ")}
                          </p>
                          <fieldset
                            disabled={busy}
                            className="grid md:grid-cols-2 gap-3"
                          >
                            {data.fields.map((k) => (
                              <label key={k} className="text-sm font-medium">
                                {ui(k) === k
                                  ? k
                                      .replace(
                                        /[A-Z]/g,
                                        (c) => " " + c.toLowerCase(),
                                      )
                                      .replace(/^./, (c) => c.toUpperCase())
                                  : ui(k)}
                                {k === "composition" ? (
                                  <textarea
                                    className={control}
                                    maxLength={600}
                                    value={values[k] ?? ""}
                                    onChange={(e) =>
                                      set({ ...values, [k]: e.target.value })
                                    }
                                  />
                                ) : (
                                  <input
                                    className={control}
                                    maxLength={600}
                                    value={values[k] ?? ""}
                                    onChange={(e) =>
                                      set({ ...values, [k]: e.target.value })
                                    }
                                  />
                                )}
                              </label>
                            ))}
                          </fieldset>
                          <div className="mt-4 flex gap-2">
                            <Button
                              disabled={busy}
                              onClick={() =>
                                void send("rows/" + (editing + 1), {
                                  values,
                                  skip: false,
                                })
                              }
                            >
                              {ui("Save & validate")}
                            </Button>
                            <Button
                              variant="ghost"
                              disabled={busy}
                              onClick={() => edit(-1)}
                            >
                              {ui("Discard")}
                            </Button>
                          </div>
                        </Card>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="grid gap-4 p-5">
        <h3 className="font-bold">{ui("3. Import medicines")}</h3>
        <p>
          {ui(modes[job.importMode])} · {job.validRows} {ui("ready ·")}{" "}
          {job.invalidRows} {ui("invalid ·")} {excluded} {ui("excluded")}
        </p>
        <p>
          {ui("Posting")} {job.validRows}{" "}
          {ui(
            "rows will change your inventory. Successful rows will stay committed if another row fails.",
          )}
        </p>
        <Button
          disabled={locked || !!job.invalidRows || !job.validRows}
          onClick={() => {
            let sent = false,
              reason = "";
            posting(true);
            void confirmAction(
              [
                ui(
                  "I checked the included rows, quantities, prices, expiry dates and scanned text.",
                ),
                reconcile
                  ? ui(
                      "I authorize the displayed adjustments to physical stock, including reductions.",
                    )
                  : "",
                ui(modes[job.importMode]),
                job.validRows + " " + ui("rows"),
                description,
                ui("Imported medicines remain private by default."),
                ui("Successful rows stay committed if another row fails."),
              ].join("\n"),
              {
                importJob: job.id,
                title: ui("Import these medicines?"),
                label: ui("Import medicines"),
                error: () => reason,
                run: async () => {
                  if (!sent) {
                    if (!(await send("import"))) {
                      reason = ui(
                        "Check the latest import status before trying again.",
                      );
                      return false;
                    }
                    sent = true;
                  }
                  try {
                    for (let i = 0; i < 10; i++) {
                      await new Promise((resolve) => setTimeout(resolve, 900));
                      const latest = await request<ImportJob>(
                        "imports/" + job.id,
                      );
                      if (latest.status === "COMPLETED") return true;
                      if (latest.status !== "APPLYING") return "pending";
                    }
                  } catch (e) {
                    reason = message(e);
                    return false;
                  }
                  return "pending";
                },
              },
            ).finally(() => posting(false));
          }}
        >
          {ui("Import medicines")}
        </Button>
      </Card>
    </div>
  );
}
