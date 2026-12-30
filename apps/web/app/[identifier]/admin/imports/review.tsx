"use client";
import { confirmAction } from "@/app/confirmation";
import { useCopy } from "@/i18n/copy";

import { useState, useRef } from "react";
import { Button, Card } from "@pharmora/ui";
import { Check, ChevronDown, Pencil, AlertTriangle } from "lucide-react";
import type {
  Preview,
  ImportJob,
  Values,
} from "../../../../../../packages/types/imports";
import { modes, useGuide } from "./guidance";
import { control, useResource, useOwner, message } from "../controls";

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

  const { request } = useOwner();
  const { description } = useGuide(job.importMode);
  const editor = useRef<HTMLHeadingElement>(null);
  const [mapping, map] = useState(data.mapping),
    [editing, edit] = useState(-1),
    [values, set] = useState<Values>({}),
    [confirmed, confirmRows] = useState(false),
    [adjust, accept] = useState(false);
  const approved = job.status === "APPROVED",
    reconcile = job.importMode === "RECONCILE";
  const changed = JSON.stringify(mapping) !== JSON.stringify(data.mapping);
  const locked = busy || editing >= 0 || changed;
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
                      confirmRows(false);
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
          <h2 className="font-bold">{ui("Review changes")}</h2>
          <span className="text-sm text-secondary">
            {job.validRows} {ui("ready ·")} {job.invalidRows} {ui("invalid ·")}{" "}
            {excluded} {ui("excluded")}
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
                <tr key={i} className="border-t align-top">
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
                              <b>{ui(k)}</b> {v}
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
                        {ui(row.field)} · {ui(row.error)}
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
                            confirmRows(false);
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
                      ui("Approved")
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {editing >= 0 && (
        <Card className="p-5">
          <h3 ref={editor} tabIndex={-1} className="font-bold">
            {ui("Correct row")} {editing + 1}
          </h3>
          <p className="my-3 text-sm wrap-anywhere">
            {ui("Original ·")} {data.rows[editing].cells.join(" / ")}
          </p>
          <fieldset
            disabled={busy}
            className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3"
          >
            {data.fields.map((k) => (
              <label key={k} className="text-sm font-medium">
                {ui(k)}
                {k === "composition" ? (
                  <textarea
                    className={control}
                    maxLength={600}
                    value={values[k] ?? ""}
                    onChange={(e) => set({ ...values, [k]: e.target.value })}
                  />
                ) : (
                  <input
                    className={control}
                    maxLength={600}
                    value={values[k] ?? ""}
                    onChange={(e) => set({ ...values, [k]: e.target.value })}
                  />
                )}
              </label>
            ))}
          </fieldset>
          <div className="mt-4 flex gap-2">
            <Button
              disabled={busy}
              onClick={() =>
                void send("rows/" + (editing + 1), { values, skip: false })
              }
            >
              {ui("Save & validate")}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => edit(-1)}>
              {ui("Discard")}
            </Button>
          </div>
        </Card>
      )}
      <Card className="grid gap-4 p-5">
        <h3 className="font-bold">
          {approved ? ui("Apply approved changes") : ui("Owner approval")}
        </h3>
        {approved ? (
          <>
            <p>
              {ui("Posting")} {job.validRows}{" "}
              {ui(
                "rows will change your inventory. Successful rows will stay committed if another row fails.",
              )}
            </p>
            <Button
              disabled={busy}
              onClick={() => {
                let sent = false,
                  reason = "";
                void confirmAction(
                  [
                    ui(modes[job.importMode]),
                    job.validRows + " " + ui("rows"),
                    description,
                    ui("Imported medicines remain private by default."),
                    ui("Successful rows stay committed if another row fails."),
                  ].join("\n"),
                  {
                    title: ui("Apply approved medicines"),
                    label: ui("Apply Import"),
                    error: () => reason,
                    run: async () => {
                      if (!sent) {
                        if (!(await send("apply"))) {
                          reason = ui(
                            "Could not apply. Refresh the import and check approval.",
                          );
                          return false;
                        }
                        sent = true;
                      }
                      try {
                        for (let i = 0; i < 10; i++) {
                          await new Promise((resolve) =>
                            setTimeout(resolve, 900),
                          );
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
                );
              }}
            >
              {ui("Apply")} {job.validRows} {ui("rows")}
            </Button>
          </>
        ) : (
          <>
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                disabled={locked}
                onChange={(e) => confirmRows(e.target.checked)}
              />{" "}
              {ui(
                "I have checked every included row against the original, including units, prices, expiry dates and OCR results.",
              )}
            </label>
            {reconcile && (
              <label>
                <input
                  type="checkbox"
                  checked={adjust}
                  onChange={(e) => accept(e.target.checked)}
                />{" "}
                {ui(
                  "I authorize the displayed adjustments to physical stock, including reductions.",
                )}
              </label>
            )}
            <Button
              disabled={
                locked ||
                !!job.invalidRows ||
                !job.validRows ||
                !confirmed ||
                (reconcile && !adjust)
              }
              onClick={() => void send("approve", { confirm: true, reconcile })}
            >
              <Check size={16} />
              {ui("Approve")} {job.validRows} {ui("rows")}
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}
