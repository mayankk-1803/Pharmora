"use client";
import { useRef, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { AnimatedButton, shakeOnError } from "./action-motion";
import { Button } from "@pharmora/ui";
type Options = {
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
  host.setAttribute("aria-label", opts.title ?? (hi ? "पुष्टि करें" : "Confirm"));
  document.body.append(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    let locked = false,
      closed = false;
    function finish(ok: boolean) {
      if (closed) return;
      closed = true;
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
      const [busy, work] = useState(false),
        [success, mark] = useState(false),
        [error, fail] = useState(""),
        [alternative, alt] = useState(false);
      async function submit() {
        if (locked) return;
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
            await showTick();
          } catch {
            locked = false;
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
      const label = opts.label ?? (hi ? "पुष्टि करें" : "Confirm");
      return (
        <>
          <h2 className="text-xl font-bold">
            {opts.title ?? (hi ? "पुष्टि करें" : "Confirm")}
          </h2>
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
