"use client";
import { AnimatedButton, useSuccess, shakeOnError } from "../../action-motion";
import { message } from "@/app/errors";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { Button } from "@pharmora/ui";
import { useCopy } from "@/i18n/copy";
import { action, control, type Call, type Task } from "./model";
export function Confirm({
  task,
  call,
  close,
}: {
  task: Task;
  call: Call;
  close: (saved: boolean) => void;
}) {
  const tick = useSuccess(),
    ui = useCopy(),
    ref = useRef<HTMLDialogElement>(null);
  const [busy, lock] = useState(false),
    [error, fail] = useState("");
  const { row: r, kind, title, group } = task;
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const f = new FormData(event.currentTarget);
    const approval = { reason: f.get("reason"), confirmed: f.has("confirm") };
    lock(true);
    fail("");
    try {
      if (kind === "edit")
        await call(group + "/" + r._id + "/revisions", {
          ...approval,
          version: r.version,
          description: f.get("description"),
          severity: f.get("severity") ?? r.severity,
          weight: Number(f.get("weight")),
          isActive: r.mandatory || f.has("enabled"),
          applicablePharmacyTypes: r.mandatory
            ? r.applicablePharmacyTypes
            : f.getAll("types"),
        });
      else
        await call(group + "/" + r._id + "/actions", {
          ...approval,
          current: r.status,
          revision:
            group === "websites" ? (r.publicationRevision ?? 0) : undefined,
          action: kind,
        });
      await tick.complete();
      close(true);
    } catch (cause) {
      shakeOnError(ref.current);
      fail(message(cause));
      lock(false);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close(false);
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,34rem)] rounded-3xl bg-card text-foreground backdrop:bg-plum-950/60"
    >
      <form className="p-6 grid gap-4 text-sm" onSubmit={submit}>
        <h2 id="confirm-title" className="text-xl font-bold">
          {ui(title)}
        </h2>
        <p className="rounded-xl bg-muted p-3 wrap-anywhere">
          {r.fullName ?? r.name ?? r.url} · {r.ruleCode ?? r.email ?? r._id}
        </p>
        {kind === "edit" ? (
          <>
            <label>
              {ui("Rule description")}
              <textarea
                name="description"
                required
                minLength={5}
                maxLength={500}
                className={control}
                rows={4}
                defaultValue={r.description}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                {ui("Severity")}
                <select
                  name="severity"
                  className={control}
                  defaultValue={r.severity}
                  disabled={r.mandatory && r.ruleCode !== "WEB_BUSINESS"}
                >
                  {["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"].map((x) => (
                    <option key={x} value={x}>
                      {ui(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui("Weight")}
                <input
                  className={control}
                  name="weight"
                  type="number"
                  min={1}
                  max={100}
                  required
                  defaultValue={r.weight}
                />
              </label>
            </div>
            <fieldset className="flex gap-4 flex-wrap" disabled={r.mandatory}>
              <legend className="mb-2">{ui("Applies to")}</legend>
              {r.allowedTypes?.map((t) => (
                <label key={t}>
                  <input
                    type="checkbox"
                    name="types"
                    value={t}
                    defaultChecked={r.applicablePharmacyTypes?.includes(t)}
                  />{" "}
                  {ui(t)}
                </label>
              ))}
              <label>
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={r.isActive}
                />{" "}
                {ui("Enabled")}
              </label>
            </fieldset>
            {r.mandatory && (
              <p>{ui("Required safeguards cannot be disabled or narrowed.")}</p>
            )}
          </>
        ) : (
          <p>
            {ui(
              kind === "restore"
                ? "Restoration leaves this website unpublished."
                : kind === "revoke"
                  ? "This signs the user out on all devices."
                  : kind === "suspend"
                    ? "Access will be restricted immediately."
                    : "This restores access without publishing a website.",
            )}
          </p>
        )}
        <label>
          {ui("Reason for this action")}
          <textarea
            className={control}
            name="reason"
            required
            minLength={5}
            maxLength={300}
            placeholder={ui(
              "Do not include passwords, tokens or patient data.",
            )}
          />
        </label>
        <label>
          <input type="checkbox" required name="confirm" />{" "}
          {ui("I confirm this action and its audit record.")}
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            className={action}
            disabled={busy}
            onClick={() => close(false)}
          >
            {ui("Cancel")}
          </button>
          <AnimatedButton busy={busy && !tick.success} success={tick.success}>
            {ui("Confirm")}
          </AnimatedButton>
        </div>
      </form>
    </dialog>
  );
}
