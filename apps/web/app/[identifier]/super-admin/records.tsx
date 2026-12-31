"use client";
import { message } from "@/app/errors";
import { LoadingLayout } from "@/app/loading-layout";

import { swashTab } from "@/app/transitions";
import { SuccessTick } from "../../action-motion";
import { Category } from "../_reports/category";
import { useState, useEffect, type FormEvent } from "react";
import { Card } from "@pharmora/ui";
import { useCopy, useIndia } from "@/i18n/copy";
import {
  action,
  control,
  type Group,
  type Row,
  type Task,
  type Result,
  type Call,
} from "./model";
import { Confirm } from "./confirm";
const states: Record<Group, string[]> = {
  pharmacies: ["ACTIVE", "SUSPENDED"],
  tenants: ["ACTIVE", "SUSPENDED"],
  users: ["ACTIVE", "SUSPENDED", "VERIFIED", "UNVERIFIED"],
  websites: ["PUBLISHED", "DRAFT", "UNPUBLISHED", "SUSPENDED"],
  "compliance-rules": ["ENABLED", "DISABLED"],
  "audit-logs": [],
};
const auditFields = {
  userId: "User ID",
  tenantId: "Tenant ID",
  pharmacyId: "Pharmacy ID",
  event: "Event type",
  from: "From date",
  to: "Through date",
};
export function Records({
  section,
  call,
  user,
}: {
  section: Group;
  call: Call;
  user: string;
}) {
  const ui = useCopy(),
    india = useIndia();
  const [order, sort] = useState(0);
  const [group, choose] = useState(section),
    [query, filter] = useState(""),
    [page, go] = useState(1),
    [history, view] = useState(""),
    [revision, bump] = useState(0),
    [task, ask] = useState<Task>(),
    [saved, notice] = useState(false);
  const [result, set] = useState<Result>(),
    [failed, fail] = useState("");
  const rules = group === "compliance-rules",
    audit = group === "audit-logs";
  useEffect(() => {
    let live = true;
    fail("");
    set(undefined);
    const params = new URLSearchParams(query);
    params.set("page", String(page));
    if (history) params.set("history", history);
    call<Result>(group + "?" + params)
      .then((v) => {
        if (live) set(v);
      })
      .catch((cause) => {
        if (live) fail(message(cause));
      });
    return () => {
      live = false;
    };
  }, [call, group, page, query, revision, history]);
  function reset(section: Group, code = "") {
    choose(section);
    sort(0);
    filter("");
    go(1);
    view(code);
    notice(false);
    bump((n) => n + 1);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new URLSearchParams();
    new FormData(e.currentTarget).forEach((v, k) => {
      if (typeof v === "string" && v.trim()) values.set(k, v.trim());
    });
    go(1);
    filter(values.toString());
    bump((n) => n + 1);
    notice(false);
  }
  function details(r: Row) {
    switch (group) {
      case "pharmacies":
        return (
          <>
            <p>
              {ui(r.pharmacyType)} · {r.city} · {r.adminCode}
            </p>
            <p>
              {ui("Tenant")} · {r.tenant?.name} · {ui(r.tenant?.status)}
            </p>
            <p>
              {ui("Website")} · {ui(r.website)}
            </p>
            {r.owners?.map((o) => (
              <p key={o._id}>
                {ui("Owner")} · {o.fullName} · {o.email} ·{" "}
                {ui(r.memberships?.find((m) => m.userId === o._id)?.status)} ·{" "}
                {ui("Onboarding")} · {ui(o.onboardingStatus)}
              </p>
            ))}
          </>
        );
      case "tenants":
        return r.pharmacies?.map((p) => (
          <p key={p._id}>
            {p.name} · {ui(p.status)}
          </p>
        ));
      case "users":
        return (
          <>
            <p>
              {r.email} · {ui(r.emailVerifiedAt ? "Verified" : "Unverified")}
            </p>
            <p>
              {ui(r.platformRole)} · {ui(r.onboardingStatus)}
            </p>
            {r.memberships?.map((m) => (
              <p key={m.tenantId}>
                {r.tenants?.find((t) => t._id === m.tenantId)?.name} ·{" "}
                {ui(m.role)} · {ui(m.status)}
              </p>
            ))}
          </>
        );
      case "websites":
        return (
          <>
            <p>{r.url}</p>
            <p>
              {ui("Last published")} · {india.stamp(r.publishedAt) ?? "—"} ·{" "}
              {ui("Versions")} {r.versionNumber ?? 0}
            </p>
            {!!r.history?.length && (
              <details>
                <summary className="cursor-pointer underline">
                  {ui("Recent versions")}
                </summary>
                {r.history.map((v) => (
                  <p key={v.versionNumber}>
                    v{v.versionNumber} · {india.stamp(v.publishedAt)}{" "}
                    {v.restoredFrom && ui("Rollback")}
                  </p>
                ))}
              </details>
            )}
          </>
        );
      case "compliance-rules":
        return (
          <>
            <p>
              {r.ruleCode} · v{r.version} · {ui(r.severity)} · {ui("Weight")}{" "}
              {r.weight}
            </p>
            <p>{r.applicablePharmacyTypes?.map((t) => ui(t)).join(" · ")}</p>
            <p className="mt-2">
              {r.version === 1 ? ui(r.description) : r.description}
            </p>
          </>
        );
      case "audit-logs":
        return (
          <>
            {[
              ["User ID", r.userId],
              ["Tenant ID", r.tenantId],
              ["Pharmacy ID", r.pharmacyId],
              [r.resourceType, r.resourceId],
            ].map(
              ([label, value], i) =>
                value && (
                  <p key={i}>
                    {ui(label)} · <code>{value}</code>
                  </p>
                ),
            )}
          </>
        );
    }
  }
  function displayName(r: Row) {
    return String(
      (audit ? r.summary : (r.name ?? r.fullName ?? r.pharmacy?.name)) ?? "",
    );
  }
  const rows = result?.items.slice() ?? [];
  if (order)
    rows.sort(
      (a, b) =>
        order *
        displayName(a).localeCompare(
          displayName(b),
          india.hindi ? "hi" : "en",
          { numeric: true },
        ),
    );
  function buttons(r: Row) {
    const command = (kind: Task["kind"], title: string) => (
      <button
        type="button"
        className={action}
        onClick={() => ask({ kind, title, row: r, group })}
      >
        {ui(title)}
      </button>
    );
    if (audit || history) return india.stamp(r.createdAt);
    if (rules)
      return (
        <>
          {command("edit", "Edit rule")}
          <button className={action} onClick={() => reset(group, r.ruleCode)}>
            {ui("Version history")}
          </button>
        </>
      );
    if (group === "users" && r._id === user) return ui("Your account");
    return (
      <>
        {r.status === "SUSPENDED"
          ? group === "websites"
            ? command("restore", "Restore website")
            : command("activate", "Activate")
          : command("suspend", "Suspend")}
        {group === "users" && command("revoke", "Revoke sessions")}
      </>
    );
  }
  return (
    <>
      {section === "pharmacies" && (
        <div className="flex gap-2">
          {(["pharmacies", "tenants"] as const).map((k) => (
            <button
              key={k}
              data-subnav=""
              aria-pressed={group === k}
              className={action + " aria-pressed:bg-muted"}
              onClick={(e) => {
                if (group !== k)
                  swashTab(e.currentTarget, "platform:" + k, () => reset(k));
              }}
            >
              {ui(k === "pharmacies" ? "Pharmacies" : "Tenants")}
            </button>
          ))}
        </div>
      )}
      {rules && (
        <p className="rounded-xl p-4 bg-muted text-sm">
          {ui(
            "Internal readiness checklist only. It does not certify government approval.",
          )}
        </p>
      )}
      {history ? (
        <button className={action} onClick={() => reset(group)}>
          ← {ui("Compliance rules")} · {history}
        </button>
      ) : (
        <Card className="p-4">
          <form
            key={group}
            className="flex gap-3 flex-wrap items-end text-sm"
            onSubmit={submit}
          >
            <label className="min-w-44 flex-1">
              {ui("Search")}
              <input
                className={control}
                name="q"
                type="search"
                maxLength={90}
              />
            </label>
            {!!states[group].length && (
              <label>
                {ui("Status")}
                <select className={control} name="status">
                  <option value="">{ui("All")}</option>
                  {states[group].map((s) => (
                    <option key={s} value={s}>
                      {ui(s)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(rules || group === "pharmacies") && (
              <label>
                {ui("Pharmacy type")}
                <select className={control} name="type">
                  <option value="">{ui("All")}</option>
                  {["RETAIL", "HOSPITAL"].map((t) => (
                    <option key={t} value={t}>
                      {ui(t)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {audit && <Category />}
            {audit &&
              Object.entries(auditFields).map(([key, label]) => (
                <label key={key} className="min-w-36 flex-1">
                  {ui(label)}
                  <input
                    className={control}
                    name={key}
                    pattern={key.endsWith("Id") ? "[a-f0-9]{24}" : undefined}
                    type={key === "from" || key === "to" ? "date" : "text"}
                  />
                </label>
              ))}
            <button className="rounded-xl min-h-11 px-5 bg-primary text-white font-semibold">
              {ui("Apply filters")}
            </button>
            <button
              className={action}
              type="reset"
              onClick={() => reset(group)}
            >
              {ui("Clear filters")}
            </button>
          </form>
        </Card>
      )}
      {saved && (
        <p className="flex gap-2 items-center" role="status">
          <SuccessTick />
          {ui("Changes saved.")}
        </p>
      )}
      {failed ? (
        <button className={action} onClick={() => bump((n) => n + 1)}>
          {failed} {ui("Retry")}
        </button>
      ) : !result ? (
        <LoadingLayout path="admin/records" />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap justify-between gap-2 px-4 py-2 items-center text-sm border-b">
            <span>
              {india.number(rows.length)} / {india.number(result.total)}{" "}
              {ui("records")}
            </span>
            <label>
              {india.hindi ? "इस पृष्ठ पर क्रम" : "Sort this page"}{" "}
              <select
                className="bg-card p-2"
                value={order}
                onChange={(e) => sort(Number(e.target.value))}
              >
                <option value="0">
                  {india.hindi ? "मूल क्रम" : "Original order"}
                </option>
                <option value="1">A → Z</option>
                <option value="-1">Z → A</option>
              </select>
              <span data-sort-arrow={order < 0 ? "desc" : "asc"} aria-hidden>
                {order ? "↑" : "↕"}
              </span>
            </label>
          </div>
          <table className="w-full text-sm text-left block lg:table lg:table-fixed">
            <thead className="bg-muted text-secondary hidden lg:table-header-group">
              <tr>
                <th className="p-4 w-[29%]">
                  {ui(audit ? "Event type" : "Record")}
                </th>
                <th className="p-4">{ui("Details")}</th>
                <th className="p-4 w-[25%]">
                  {ui(audit || history ? "Date" : "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="block lg:table-row-group">
              {rows.map((r) => (
                <tr
                  key={r._id}
                  data-order=""
                  data-flip-id={group + r._id}
                  className="block lg:table-row border-b align-top wrap-anywhere"
                >
                  <td className="block lg:table-cell p-4">
                    <strong>
                      {audit ? (
                        <>
                          {ui(r.summary)}
                          <span className="block text-xs font-normal">
                            {ui(r.category)} · {r.event}
                          </span>
                        </>
                      ) : rules ? (
                        ui(r.name)
                      ) : (
                        (r.name ?? r.fullName ?? r.pharmacy?.name)
                      )}
                    </strong>
                    <code className="block text-xs text-secondary mt-1">
                      {r._id}
                    </code>
                    {!audit && (
                      <span className="inline-block bg-muted px-2 py-1 rounded-lg font-semibold mt-2 text-xs">
                        {ui(
                          rules
                            ? r.isActive
                              ? "Enabled"
                              : "Disabled"
                            : r.status,
                        )}
                      </span>
                    )}
                  </td>
                  <td className="block lg:table-cell p-4 leading-relaxed text-secondary">
                    {details(r)}
                  </td>
                  <td className="block lg:table-cell p-4">
                    {audit ||
                    history ||
                    (group === "users" && r._id === user) ? (
                      buttons(r)
                    ) : (
                      <details
                        className="row-options"
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            e.currentTarget.open = false;
                            e.currentTarget.querySelector("summary")?.focus();
                          }
                        }}
                      >
                        <summary>
                          {ui("Actions")}{" "}
                          <span className="sr-only">{displayName(r)}</span>
                        </summary>
                        <div className="grid gap-2 pt-2">{buttons(r)}</div>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!result.items.length && (
            <p className="p-6">{ui("No records found")}</p>
          )}
          <footer className="flex flex-wrap justify-between items-center gap-3 p-4 text-sm">
            <button
              disabled={page === 1}
              onClick={() => go(page - 1)}
              className={action}
            >
              {ui("Previous")}
            </button>
            <span>
              {ui("Page")} {page} /{" "}
              {Math.max(1, Math.ceil(result.total / result.pageSize))} ·{" "}
              {india.number(result.total)} {ui("records")}
            </span>
            <button
              disabled={page * result.pageSize >= result.total}
              onClick={() => go(page + 1)}
              className={action}
            >
              {ui("Next")}
            </button>
          </footer>
        </Card>
      )}
      {task && (
        <Confirm
          task={task}
          call={call}
          close={(success) => {
            ask(undefined);
            if (success) {
              notice(true);
              bump((n) => n + 1);
            }
          }}
        />
      )}
    </>
  );
}
