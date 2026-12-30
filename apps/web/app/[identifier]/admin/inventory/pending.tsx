"use client";
import { confirmAction } from "@/app/confirmation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@pharmora/ui";
import { HardDrive } from "lucide-react";
import { useCopy, useIndia } from "@/i18n/copy";
import {
  accountChanged,
  currentMarker,
  unlock,
  watchAccount,
  optedIn,
  type Draft,
  type Vault,
} from "@/pwa/drafts";
import { useOwner, message } from "../controls";
import { FieldError } from "../../../(auth)/client";

export function Pending({
  vault,
  enable,
  applied,
  count,
  changed,
}: {
  vault?: Vault;
  enable: (v: Vault | undefined) => void;
  applied: () => void;
  count: number;
  changed: (n: number) => void;
}) {
  const { profile, request } = useOwner(),
    ui = useCopy(),
    india = useIndia();
  const [rows, display] = useState<Draft[]>([]),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [available, support] = useState(false);
  const authorize = useCallback(async () => {
    const before = currentMarker();
    const result = await request<{ key: string }>("inventory/draft-key");
    return unlock(profile.id, result.key, before);
  }, [request, profile.id]);
  const check = useCallback(
    async (review: boolean) => {
      lock(true);
      fail("");
      display([]);
      try {
        const store = await authorize();
        const total = await store.count();
        enable(store);
        changed(total);
        if (review) {
          const list = await store.list();
          if (!document.hidden && navigator.onLine) display(list);
        }
      } catch {
        fail(
          "Connect and sign in to access local drafts. Check browser storage permissions.",
        );
      } finally {
        lock(false);
      }
    },
    [authorize, changed, enable],
  );
  useEffect(() => {
    try {
      if (
        !isSecureContext ||
        !window.indexedDB ||
        !crypto.subtle ||
        (process.env.NODE_ENV === "production" &&
          location.protocol !== "https:")
      )
        return;
    } catch {
      return;
    }
    let live = true;
    const reset = () => {
      display([]);
      enable(undefined);
      changed(0);
    };
    const hide = () => {
      display([]);
    };
    const resume = () => {
      void optedIn(profile.id).then((enabled) => {
        if (!live) return;
        support(true);
        if (enabled && navigator.onLine && !document.hidden) void check(false);
      });
    };
    resume();
    const stop = watchAccount(() => {
      reset();
      location.reload();
    });
    window.addEventListener("online", resume);
    window.addEventListener("offline", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      live = false;
      stop();
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [check, enable, changed, profile.id]);
  async function act(d: Draft, apply: boolean) {
    if (
      busy ||
      !(await confirmAction(
        ui(
          apply
            ? "Apply this permanent movement to server stock?"
            : "Delete this local draft?",
        ),
      ))
    )
      return;
    lock(true);
    fail("");
    try {
      const store = await authorize();
      const pending = await store.list();
      if (
        !pending.some(
          (row) => row.body.idempotencyKey === d.body.idempotencyKey,
        )
      )
        throw Error("Draft already removed.");
      if (apply) {
        await request(
          "inventory/" + encodeURIComponent(d.item) + "/movements",
          "POST",
          d.body,
        );
        applied();
      }
      await store.remove(d);
      const remaining = await store.list();
      display(!document.hidden && navigator.onLine ? remaining : []);
      changed(await store.count());
    } catch (e) {
      fail(
        e instanceof FieldError
          ? e.field === "version"
            ? "Stock changed. Review current stock and create a new draft."
            : message(e)
          : "Could not finish. Reconnect and review before retrying.",
      );
    } finally {
      lock(false);
    }
  }
  async function disable() {
    if (
      !(await confirmAction(
        ui("Turn off drafts and delete all local drafts on this device?"),
      ))
    )
      return;
    lock(true);
    await accountChanged();
    display([]);
    enable(undefined);
    changed(0);
    fail("");
    lock(false);
  }
  if (!available) return null;
  return (
    <section className="bg-card border rounded-2xl p-4 grid gap-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <HardDrive size={19} />
        <strong className="mr-auto">
          {ui("Local stock drafts")}
          {vault && (
            <span role="status">
              {" "}
              · {india.number(count)} {ui("pending sync")}
            </span>
          )}
        </strong>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => void check(true)}
        >
          {ui(vault ? "Review pending drafts" : "Enable local drafts")}
        </Button>
        {vault && (
          <Button
            disabled={busy}
            variant="ghost"
            onClick={() => void disable()}
          >
            {ui("Turn off local drafts")}
          </Button>
        )}
      </div>
      <p className="text-secondary">
        {ui(
          "Optional on this device. Drafts do not change stock. Signing out or switching accounts deletes them.",
        )}
      </p>
      {error && <p role="alert">{ui(error)}</p>}
      {rows.map((d) => (
        <article
          className="border-t pt-3 grid gap-2"
          key={d.body.idempotencyKey}
        >
          <strong>
            {d.name} {d.batch && " · " + d.batch}
          </strong>
          <p>
            {ui("Local draft only")} · {india.date(new Date(d.created))} ·{" "}
            {ui("Version")} {d.body.expectedVersion}
          </p>
          <p>
            {ui(d.body.type)} · {india.number(d.body.quantity)} {d.body.unit} ·{" "}
            {d.body.reason}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void act(d, true)}>
              {ui("Apply movement")}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => void act(d, false)}
            >
              {ui("Discard draft")}
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}
