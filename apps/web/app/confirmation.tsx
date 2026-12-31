"use client";
import { useRef, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { AnimatedButton, shakeOnError } from "./action-motion";
import { Button } from "@pharmora/ui";
import { TriangleAlert, Trash2 } from "lucide-react";
import { enabled } from "./effects";
export type Recovery = {
  title: string;
  description: string;
  content?: ReactNode;
  label: string;
  action: () => void;
};
type Options = {
  blocked?: Recovery;
  recover?: (error: unknown) => Promise<Recovery | undefined>;
  removal?: string;
  title?: string;
  label?: string;
  run?: () => Promise<unknown>;
  hold?: boolean;
  error?: () => string;
};
export const showTick = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 650));
export function Hold({
  children,
  run,
  disabled,
  busy,
  success,
  secondary = false,
}: {
  children: ReactNode;
  run: () => void;
  disabled?: boolean;
  busy?: boolean;
  success?: boolean;
  secondary?: boolean;
}) {
  const timer = useRef<number | undefined>(undefined),
    [holding, set] = useState(false);
  const hi =
    typeof document !== "undefined" && document.documentElement.lang === "hi";
  function stop() {
    clearTimeout(timer.current);
    timer.current = undefined;
    set(false);
  }
  useEffect(() => {
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("blur", stop);
      clearTimeout(timer.current);
    };
  }, []);
  function start() {
    if (disabled || busy || success || timer.current !== undefined) return;
    set(true);
    timer.current = window.setTimeout(() => {
      stop();
      run();
    }, 950);
  }
  return (
    <AnimatedButton
      type="button"
      variant={secondary ? "ghost" : undefined}
      className="relative overflow-hidden touch-none select-none border"
      busy={!!busy}
      success={!!success}
      disabled={disabled || success}
      onPointerDown={(e) => {
        if (e.button === 0 && e.isPrimary) {
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          stop();
      }}
      onPointerUp={stop}
      onLostPointerCapture={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onKeyDown={(e) => {
        if ([" ", "Enter"].includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) start();
        } else if (e.key === "Escape") stop();
      }}
      onKeyUp={stop}
      onClick={(e) => {
        if (e.detail === 0 && !holding && !busy && !success) run();
      }}
    >
      {holding && <span aria-hidden className="hold-fill" />}
      {hi ? "दबाए रखें" : "Hold"} · {children}
    </AnimatedButton>
  );
}
export function confirmAction(
  detail: string,
  opts: Options = {},
): Promise<boolean> {
  const hi =
    typeof document !== "undefined" && document.documentElement.lang === "hi";
  const host = document.createElement("dialog");
  host.className =
    "m-auto w-[min(92vw,30rem)] rounded-2xl border bg-card text-foreground p-6 backdrop:bg-black/55 shadow-xl";
  if (opts.removal) host.classList.add("remove-dialog");
  host.setAttribute(
    "aria-label",
    opts.blocked?.title ?? opts.title ?? (hi ? "पुष्टि करें" : "Confirm"),
  );
  document.body.append(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    let locked = false,
      closed = false;
    async function finish(ok: boolean) {
      if (closed) return;
      closed = true;
      if (opts.removal && enabled(host))
        await host
          .animate(
            [
              { opacity: 1, scale: "1" },
              { opacity: 0, scale: ".95" },
            ],
            { duration: 250, fill: "forwards" },
          )
          .finished.catch(() => {});
      host.close();
      root.unmount();
      host.remove();
      resolve(ok);
    }
    host.oncancel = (e) => {
      e.preventDefault();
      if (!locked) finish(false);
    };
    function Panel() {
      const [blocked, block] = useState(opts.blocked);
      const heading = useRef<HTMLHeadingElement>(null);
      useEffect(() => {
        if (blocked) {
          host.setAttribute("aria-label", blocked.title);
          heading.current?.focus();
        }
      }, [blocked]);
      const [busy, work] = useState(false),
        [success, mark] = useState(false),
        [error, fail] = useState(""),
        [alternative, alt] = useState(false);
      async function submit() {
        if (locked || closed || blocked) return;
        locked = true;
        if (opts.run) {
          work(true);
          fail("");
          try {
            const result = await opts.run();
            if (result === "pending") {
              finish(true);
              return;
            }
            if (result === false) throw Error();
            work(false);
            mark(true);
            if (!opts.removal) await showTick();
          } catch (cause) {
            const recovery = await opts.recover?.(cause).catch(() => undefined);
            locked = false;
            if (recovery) {
              work(false);
              block(recovery);
              return;
            }
            work(false);
            shakeOnError(host);
            fail(
              opts.error?.() ||
                (hi
                  ? "कार्रवाई असफल। जानकारी जाँचें और पुनः प्रयास करें।"
                  : "Action failed. Check the details and try again."),
            );
            return;
          }
        }
        finish(true);
      }
      if (blocked)
        return (
          <div className="recovery-panel">
            <TriangleAlert
              aria-hidden
              size={44}
              className="rounded-full p-2 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
            />
            <h2 tabIndex={-1} ref={heading} className="font-bold text-xl mt-3">
              {blocked.title}
            </h2>
            {opts.removal && (
              <p className="mt-3 wrap-anywhere">
                {hi ? "दवा" : "Medicine"} · <strong>{opts.removal}</strong>
              </p>
            )}
            <p className="my-3">{blocked.description}</p>
            {blocked.content}
            <div className="flex flex-wrap justify-end gap-3 mt-5">
              <Button variant="ghost" onClick={() => finish(false)}>
                {hi ? "रद्द करें" : "Cancel"}
              </Button>
              <Button
                onClick={async () => {
                  if (closed || locked) return;
                  locked = true;
                  await finish(false);
                  blocked.action();
                }}
              >
                {blocked.label}
              </Button>
            </div>
          </div>
        );
      const label = opts.label ?? (hi ? "पुष्टि करें" : "Confirm");
      return (
        <>
          {opts.removal && <Trash2 className="trash-symbol" aria-hidden />}
          <h2 className="text-xl font-bold">
            {opts.title ?? (hi ? "पुष्टि करें" : "Confirm")}
          </h2>
          {opts.removal && (
            <strong className="block mt-3 wrap-anywhere">{opts.removal}</strong>
          )}
          <p className="my-4 whitespace-pre-line wrap-anywhere">{detail}</p>
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-3 justify-end">
            <Button
              variant="ghost"
              disabled={busy || success}
              onClick={() => finish(false)}
            >
              {hi ? "रद्द करें" : "Cancel"}
            </Button>
            {opts.hold && !alternative ? (
              <Hold run={submit} busy={busy} success={success}>
                {label}
              </Hold>
            ) : (
              <AnimatedButton
                busy={busy}
                success={success}
                disabled={success}
                onClick={submit}
              >
                {label}
              </AnimatedButton>
            )}
          </div>
          {opts.hold && !alternative && (
            <button
              className="underline text-sm mt-4"
              disabled={busy || success}
              onClick={() => alt(true)}
            >
              {hi
                ? "बिना दबाए पुष्टि का विकल्प"
                : "Use a standard confirmation instead"}
            </button>
          )}
        </>
      );
    }
    flushSync(() => root.render(<Panel />));
    host.showModal();
  });
}
