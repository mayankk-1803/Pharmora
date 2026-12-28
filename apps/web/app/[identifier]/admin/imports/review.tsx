"use client";
import { useState, useRef } from "react";
import { Button, Card } from "@pharmora/ui";
import { Check, ChevronDown, Pencil, AlertTriangle } from "lucide-react";
import type {
  Preview,
  ImportJob,
  Values,
} from "../../../../../../packages/types/imports";
import { control, useResource } from "../controls";

type Props = {
  job: ImportJob;
  send: (action: string, data?: object) => Promise<boolean>;
  busy: boolean;
};
export function Review(props: Props) {
  const { value, pending } = useResource<Preview>(
    "imports/" + props.job.id + "/preview",
  );
  if (!value) return pending;
  if (value.revision !== props.job.revision)
    return (
      <p role="alert">
        Review changed in another session. Refresh this import.
      </p>
    );
  return <Rows {...props} data={value} />;
}
function Rows({ job, send, busy, data }: Props & { data: Preview }) {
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
          <details open={changed || !Object.keys(data.mapping).length}>
            <summary className="font-semibold cursor-pointer">
              Column mapping · {Object.keys(mapping).length} matched{" "}
              <ChevronDown className="inline" size={16} />
            </summary>
            <p className="text-sm text-secondary my-3">
              Match fields to the original columns. Remapping replaces manual
              edits and exclusions. Each column can be used once.
            </p>
            <fieldset
              disabled={busy || editing >= 0}
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-w-0"
            >
              {data.fields.map((field) => (
                <label key={field} className="text-sm min-w-0 font-medium">
                  {field}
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
                    <option value="">Ignore</option>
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
                onClick={() => {
                  if (confirm("Rebuild all rows from the original columns?"))
                    void send("mapping", { mapping });
                }}
              >
                Validate mapping
              </Button>
              <Button
                variant="ghost"
                disabled={busy || !changed}
                onClick={() => map(data.mapping)}
              >
                Undo mapping
              </Button>
            </div>
          </details>
        </Card>
      )}
      <Card className="min-w-0 overflow-hidden">
        <div className="p-5 flex items-center justify-between flex-wrap gap-3">
          <h2 className="font-bold">Review changes</h2>
          <span className="text-sm text-secondary">
            {job.validRows} ready · {job.invalidRows} invalid · {excluded}{" "}
            excluded
          </span>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-label="Inventory rows"
          className="overflow-auto max-h-[58dvh]"
        >
          <table className="w-full text-sm text-left">
            <thead className="sticky top-0 bg-muted">
              <tr>
                {["Row", "Medicine & source", "Proposed change", "Review"].map(
                  (h) => (
                    <th key={h} className="p-3">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, i) => (
                <tr key={i} className="border-t align-top">
                  <td className="p-3 tabular-nums">
                    {i + 1}
                    {row.confidence != null && (
                      <div className="mt-2 text-xs text-amber-800 dark:text-amber-300 whitespace-nowrap">
                        OCR {row.confidence}%
                      </div>
                    )}
                  </td>
                  <td className="p-3 min-w-44 max-w-72 wrap-anywhere">
                    <strong>
                      {row.values.name ||
                        row.values.brand ||
                        row.values.sku ||
                        "Unmatched"}
                    </strong>
                    <details className="mt-1">
                      <summary className="text-secondary cursor-pointer">
                        All values
                      </summary>
                      {Object.entries(row.values).map(
                        ([k, v]) =>
                          v && (
                            <p key={k} className="whitespace-pre-line">
                              <b>{k}</b> {v}
                            </p>
                          ),
                      )}
                      <p className="text-secondary mt-2">
                        Source · {row.cells.join(" / ")}
                      </p>
                    </details>
                  </td>
                  <td className="p-3 min-w-56 max-w-md wrap-anywhere">
                    {row.skip ? (
                      "Excluded"
                    ) : row.error ? (
                      <span className="text-red-700 dark:text-red-300">
                        <AlertTriangle size={15} className="inline" />{" "}
                        {row.field} · {row.error}
                      </span>
                    ) : (
                      row.proposal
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
                          <Pencil size={14} className="inline" /> Edit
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
                          {row.skip ? "Restore" : "Exclude"}
                        </button>
                      </div>
                    ) : row.skip ? (
                      "Excluded"
                    ) : (
                      "Approved"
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
            Correct row {editing + 1}
          </h3>
          <p className="my-3 text-sm wrap-anywhere">
            Original · {data.rows[editing].cells.join(" / ")}
          </p>
          <fieldset
            disabled={busy}
            className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3"
          >
            {data.fields.map((k) => (
              <label key={k} className="text-sm font-medium">
                {k}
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
              Save & validate
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => edit(-1)}>
              Discard
            </Button>
          </div>
        </Card>
      )}
      <Card className="grid gap-4 p-5">
        <h3 className="font-bold">
          {approved ? "Apply approved changes" : "Owner approval"}
        </h3>
        {approved ? (
          <>
            <p>
              Posting {job.validRows} rows will change your inventory.
              Successful rows will stay committed if another row fails.
            </p>
            <Button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "Apply " +
                      job.validRows +
                      " approved rows to this pharmacy now?",
                  )
                )
                  void send("apply");
              }}
            >
              Apply {job.validRows} rows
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
              I have checked every included row against the original, including
              units, prices, expiry dates and OCR results.
            </label>
            {reconcile && (
              <label>
                <input
                  type="checkbox"
                  checked={adjust}
                  onChange={(e) => accept(e.target.checked)}
                />{" "}
                I authorize the displayed adjustments to physical stock,
                including reductions.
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
              Approve {job.validRows} rows
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}
