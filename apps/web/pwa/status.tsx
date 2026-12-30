"use client";
import { confirmAction } from "@/app/confirmation";
import { useEffect, useState } from "react";
import { Download, WifiOff, Plus } from "lucide-react";
import { useCopy } from "@/i18n/copy";

type Prompt = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function AppStatus() {
  const ui = useCopy();
  const [prompt, setPrompt] = useState<Prompt>(),
    [installed, setInstalled] = useState(false),
    [ios, showIos] = useState(false),
    [waiting, update] = useState<ServiceWorker>(),
    [connection, set] = useState<"online" | "offline" | "stale" | "checking">(
      "checking",
    );
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)");
    const mode = () =>
      setInstalled(
        standalone.matches ||
          ("standalone" in navigator && navigator.standalone === true),
      );
    mode();
    const offered = (event: Event) => {
      if ("prompt" in event && "userChoice" in event) {
        event.preventDefault();
        setPrompt(event as Prompt);
      }
    };
    const done = () => {
      setInstalled(true);
      setPrompt(undefined);
    };
    const secure =
      isSecureContext &&
      (location.protocol === "https:" || process.env.NODE_ENV !== "production");
    let live = true,
      timer: number | undefined,
      seq = 0;
    let unwatch: (() => void) | undefined;
    const check = async () => {
      window.clearTimeout(timer);
      const current = ++seq;
      if (document.hidden && navigator.onLine) return;
      let ok = false;
      if (navigator.onLine)
        try {
          const res = await fetch("/api/v1/health/live", {
            cache: "no-store",
            credentials: "omit",
            signal: AbortSignal.timeout(6000),
          });
          ok = res.ok && (await res.json()).status === "ok";
        } catch {
          ok = false;
        }
      if (!live || seq !== current) return;
      set((old) =>
        !ok
          ? "offline"
          : old === "offline" || old === "stale"
            ? "stale"
            : "online",
      );
      timer = window.setTimeout(check, ok ? 60000 : 12000);
    };
    void check();
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    document.addEventListener("visibilitychange", check);
    if (secure && "serviceWorker" in navigator) {
      const safari =
        "standalone" in navigator &&
        /Safari/.test(navigator.userAgent) &&
        !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
      standalone.addEventListener("change", mode);
      window.addEventListener("beforeinstallprompt", offered);
      window.addEventListener("appinstalled", done);
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          if (!live) return;
          showIos(safari);
          const inspect = () => {
            if (!live) return;
            if (reg.waiting && navigator.serviceWorker.controller)
              update(reg.waiting);
            const worker = reg.installing;
            worker?.addEventListener("statechange", () => {
              if (
                live &&
                worker.state === "installed" &&
                navigator.serviceWorker.controller
              )
                update(worker);
            });
          };
          inspect();
          reg.addEventListener("updatefound", inspect);
          unwatch = () => reg.removeEventListener("updatefound", inspect);
        })
        .catch(() => {});
    }
    return () => {
      live = false;
      unwatch?.();
      window.clearTimeout(timer);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      document.removeEventListener("visibilitychange", check);
      standalone.removeEventListener("change", mode);
      window.removeEventListener("beforeinstallprompt", offered);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.connection = connection;
    window.dispatchEvent(new Event("pharmora-connection"));
  }, [connection]);
  return (
    <div className="mr-auto flex flex-wrap items-center gap-x-3 text-xs font-semibold">
      {installed && (
        <span className="flex gap-2 items-center">
          <Plus className="rounded-lg bg-primary text-white" strokeWidth={4} />
          Pharmora · {ui("Installed")}
        </span>
      )}
      {connection === "online" && (
        <span
          role="status"
          className="text-secondary inline-flex items-center gap-1"
        >
          <span className="size-2 rounded-full bg-emerald-500" />
          {ui("Online")}
        </span>
      )}
      {!installed && prompt && (
        <button
          className="flex min-h-11 items-center gap-2 text-foreground"
          onClick={async () => {
            setPrompt(undefined);
            try {
              await prompt.prompt();
              await prompt.userChoice;
            } catch {}
          }}
        >
          <Download size={16} />
          {ui("Install Pharmora")}
        </button>
      )}
      {!installed && !prompt && ios && (
        <details>
          <summary className="cursor-pointer py-3">
            {ui("Install Pharmora")}
          </summary>
          <p className="max-w-xs pb-3">
            {ui("In Safari, tap Share, then Add to Home Screen and Add.")}
          </p>
        </details>
      )}
      {waiting && (
        <button
          className="min-h-11 underline"
          onClick={async () => {
            if (
              await confirmAction(ui("Save your work first. Reload to update?"))
            ) {
              navigator.serviceWorker.addEventListener(
                "controllerchange",
                () => location.reload(),
                { once: true },
              );
              waiting.postMessage("activate-update");
            }
          }}
        >
          {ui("Update available")}
        </button>
      )}
      {(connection === "offline" || connection === "stale") && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-0 z-[100] flex items-center justify-center gap-2 bg-amber-100 text-amber-950 px-4 py-2 pb-[max(8px,env(safe-area-inset-bottom))]"
        >
          <WifiOff size={17} />
          {connection === "offline"
            ? ui(
                "Offline · Stock is unconfirmed. Only local drafts are available.",
              )
            : ui("Reconnected · Refresh to see current stock.")}
          <button
            className="min-h-11 underline"
            onClick={() => location.reload()}
          >
            {ui("Refresh")}
          </button>
        </div>
      )}
    </div>
  );
}
