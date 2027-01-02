"use client";
import { AnimatedButton, useActionGroup } from "@/app/action-motion";
import { LoadingLayout } from "@/app/loading-layout";
import { useState, useEffect, useRef } from "react";
import { CurtainLink as Link } from "@/app/transitions";
import { Bell, Settings2, CheckCheck } from "lucide-react";
import { useCopy, useIndia } from "@/i18n/copy";
import { useOwner, control } from "../controls";
const text: Record<string, string> = {
  STAFF_REVOKED: "Staff invitation revoked",
  STAFF_INVITED: "Staff invitation created",
  STAFF_RESENT: "Staff invitation resent",
  STAFF_ACCEPTED: "Staff member joined",
  licencesDue: "Drug licence expiry or renewal approaching",
  licencesPast: "Drug licence date has passed",
  pharmacistsDue: "Pharmacist registration date approaching",
  pharmacistsPast: "Pharmacist registration date has passed",
  low: "Low stock items",
  out: "Out of stock items",
  expiring: "Batches nearing expiry",
  expired: "Expired batches with stock",
  overdue: "Inventory updates overdue",
  readiness: "Incomplete readiness checks",
  IMPORT_COMPLETED: "Inventory import completed",
  IMPORT_PARTIALLY_COMPLETED: "Inventory import partially completed",
  IMPORT_FAILED: "Inventory import failed",
  WEBSITE_PUBLISHED: "Website published",
  WEBSITE_UNPUBLISHED: "Website unpublished",
  WEBSITE_UPDATED: "Website publication updated",
  WEBSITE_ROLLED_BACK: "Previous website design restored",
  ADMIN_WEBSITES_SUSPEND: "Website suspended",
  ADMIN_WEBSITES_RESTORE: "Website restored to unpublished status",
};
const topics: Record<string, string> = {
  staff: "Staff invitations",
  low: "Low stock",
  out: "Out of stock",
  expiry: "Medicine expiry",
  licences: "Drug Licences",
  pharmacists: "Pharmacists",
  inventory: "Medicine Inventory",
  compliance: "Compliance Readiness",
  imports: "Smart Import",
  publishing: "Publishing",
};
type Notice = {
  _id: string;
  type: string;
  severity: string;
  messageKey: string;
  safeMetadata?: { count?: number; day?: string };
  readAt?: string;
  resolvedAt?: string;
  createdAt: string;
};
type Result = {
  unread: number;
  total: number;
  items: Notice[];
  muted: string[];
  topics: string[];
};
const update = "pharmora-inbox";
export function Inbox({ compact = false }: { compact?: boolean }) {
  const { request, base } = useOwner(),
    ui = useCopy(),
    india = useIndia();
  const [data, set] = useState<Result>(),
    [page, go] = useState(1),
    [severity, filter] = useState(""),
    [unread, only] = useState(false),
    [error, fail] = useState(false),
    [busy, lock] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    let generation = 0;
    async function load() {
      if (document.hidden) return;
      const n = ++generation;
      try {
        const result = await request<Result>(
          "notifications?page=" +
            page +
            (severity ? "&severity=" + severity : "") +
            (unread ? "&unread=true" : ""),
        );
        if (n === generation) {
          set(result);
          fail(false);
          if (page > 1 && !result.items.length) go(1);
        }
      } catch {
        if (n === generation) {
          fail(true);
          set(undefined);
        }
      }
    }
    void load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener(update, load);
    document.addEventListener("visibilitychange", load);
    return () => {
      generation++;
      window.clearInterval(timer);
      window.removeEventListener(update, load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [page, severity, unread, request]);
  const action = useActionGroup();
  async function patch(path: string, body: unknown) {
    if (busy) return;
    if (path !== "preferences") action.begin(path);
    lock(true);
    try {
      await request("notifications/" + path, "PATCH", body);
      if (path !== "preferences") await action.complete();
      window.dispatchEvent(new Event(update));
    } catch {
      fail(true);
    } finally {
      action.end();
      lock(false);
    }
  }
  const total = data?.unread ?? 0;
  const panel = (
    <section className="bg-card border rounded-2xl p-4 sm:p-5 text-sm space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="mr-auto">
          {ui("Unread")} · {data ? india.number(total) : "—"}
        </strong>
        <AnimatedButton
          plain
          {...action.props("all/read")}
          className="inline-flex items-center gap-2 underline min-h-11 disabled:opacity-50"
          disabled={busy || !total}
          onClick={() => void patch("all/read", { read: true })}
        >
          <CheckCheck size={16} />
          {ui("Mark all as read")}
        </AnimatedButton>
      </div>
      {!compact && (
        <div className="flex items-end flex-wrap gap-4">
          <label>
            {ui("Severity")}
            <select
              className={control}
              value={severity}
              onChange={(e) => {
                go(1);
                filter(e.target.value);
              }}
            >
              <option value="">{ui("All")}</option>
              {["critical", "warning", "info"].map((k) => (
                <option key={k} value={k}>
                  {ui(k)}
                </option>
              ))}
            </select>
          </label>
          <label className="py-3">
            <input
              type="checkbox"
              checked={unread}
              onChange={(e) => {
                go(1);
                only(e.target.checked);
              }}
            />{" "}
            {ui("Unread only")}
          </label>
        </div>
      )}
      {error && (
        <button
          className="underline"
          onClick={() => window.dispatchEvent(new Event(update))}
        >
          {ui("Retry")}
        </button>
      )}
      {!data && !error && <LoadingLayout path="notifications" />}
      {data && !data.items.length && (
        <p className="text-secondary">{ui("No notifications here")}</p>
      )}
      {data?.items.slice(0, compact ? 4 : 12).map((r) => (
        <article
          key={r._id}
          className={"p-3 rounded-xl border " + (!r.readAt ? "bg-muted" : "")}
        >
          <div className="flex gap-2 items-center text-xs text-secondary">
            <span
              className={
                "size-2 rounded-full " +
                (r.resolvedAt
                  ? "bg-plum-400"
                  : r.severity === "critical"
                    ? "bg-red-500"
                    : r.severity === "warning"
                      ? "bg-amber-500"
                      : "bg-plum-500")
              }
            />
            {ui(r.resolvedAt ? "Closed" : r.severity)} ·{" "}
            {india.stamp(r.createdAt)}{" "}
            {!r.readAt && <strong>{ui("Unread")}</strong>}
          </div>
          <Link
            className="block mt-2 font-semibold hover:underline"
            href={base + "/" + r.type}
            onClick={() => {
              if (menu.current) menu.current.open = false;
              if (!r.readAt) void patch(r._id + "/read", { read: true });
            }}
          >
            {ui(text[r.messageKey] ?? r.messageKey)}
            {r.safeMetadata?.day
              ? " · " + india.day(r.safeMetadata.day)
              : ["inventory", "compliance"].includes(r.type)
                ? " · " + india.number(r.safeMetadata?.count ?? 0)
                : ""}
          </Link>
          <AnimatedButton
            plain
            {...action.props(r._id + "/read")}
            className="min-h-10 underline text-xs"
            disabled={busy}
            onClick={() => void patch(r._id + "/read", { read: !r.readAt })}
          >
            {ui(r.readAt ? "Mark unread" : "Mark as read")}
          </AnimatedButton>
        </article>
      ))}
      {compact ? (
        <Link
          className="block underline font-semibold"
          href={base + "/notifications"}
          onClick={() => {
            if (menu.current) menu.current.open = false;
          }}
        >
          {ui("All notifications")}
        </Link>
      ) : (
        data && (
          <footer className="flex items-center justify-between">
            <button
              className="min-h-11 disabled:opacity-40"
              disabled={page === 1}
              onClick={() => go(page - 1)}
            >
              {ui("Previous")}
            </button>
            {page} · {india.number(data.total)}
            <button
              className="min-h-11 disabled:opacity-40"
              disabled={page * 12 >= data.total}
              onClick={() => go(page + 1)}
            >
              {ui("Next")}
            </button>
          </footer>
        )
      )}
    </section>
  );
  if (compact)
    return (
      <details
        ref={menu}
        className="relative"
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.open = false;
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget))
            e.currentTarget.open = false;
        }}
      >
        <summary
          aria-label={ui("Notifications") + " · " + (data ? total : "—")}
          className="relative list-none cursor-pointer grid place-items-center size-11 rounded-xl hover:bg-muted"
        >
          <Bell size={20} />
          {!!total && (
            <span className="absolute top-0 right-0 rounded-full min-w-5 p-1 bg-primary text-white text-[10px] leading-none text-center">
              {total > 99 ? "99+" : total}
            </span>
          )}
        </summary>
        <div className="fixed top-28 inset-x-3 sm:absolute sm:top-full sm:left-auto sm:right-0 sm:w-96 max-h-[65dvh] overflow-y-auto shadow-xl z-50 rounded-2xl">
          {panel}
        </div>
      </details>
    );
  return (
    <div className="space-y-6">
      <h1 className="font-bold text-3xl">{ui("Notifications")}</h1>
      <div className="grid gap-5 xl:grid-cols-[1fr_18rem] items-start">
        {panel}
        {data && (
          <section className="bg-card p-5 border rounded-2xl">
            <h2 className="flex items-center gap-2 font-bold">
              <Settings2 size={18} />
              {ui("Notification preferences")}
            </h2>
            <p className="text-sm text-secondary my-3">
              {ui("Choose alerts for this pharmacy.")}
            </p>
            {data.topics.map((t) => (
              <label
                className="flex gap-3 items-center min-h-11 text-sm"
                key={t}
              >
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={!data.muted.includes(t)}
                  onChange={(e) =>
                    void patch("preferences", {
                      muted: e.target.checked
                        ? data.muted.filter((v) => v !== t)
                        : [...data.muted, t],
                    })
                  }
                />
                {ui(topics[t])}
              </label>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
