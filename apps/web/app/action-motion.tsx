"use client";
import { useState, useEffect, useRef, type ComponentProps } from "react";
import { Button } from "@pharmora/ui";
import { enabled, timing } from "./effects";
export function SuccessTick({ size = 20 }: { size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path className="success-path" pathLength="1" d="M4 12.5 9.5 18 20 6" />
    </svg>
  );
}
export const showTick = () =>
  new Promise<void>((resolve) => window.setTimeout(resolve, 900));
export function useSuccess() {
  const [success, set] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!success) return;
    timer.current = window.setTimeout(() => set(false), timing.success);
    return () => window.clearTimeout(timer.current);
  }, [success]);
  function mark(value = true) {
    set(value);
  }
  return {
    success,
    mark,
    async complete() {
      mark();
      await showTick();
    },
  };
}
// Only the initiating control in a repeated list receives feedback.
export function useActionGroup() {
  const [current, select] = useState("");
  const tick = useSuccess();
  return {
    begin(key: string) {
      tick.mark(false);
      select(key);
    },
    end() {
      select("");
    },
    complete: tick.complete,
    props(key: string) {
      return {
        busy: current === key && !tick.success,
        success: current === key && tick.success,
      };
    },
  };
}
export function AnimatedButton({
  success,
  busy,
  children,
  disabled,
  plain,
  ...props
}: ComponentProps<"button"> & {
  success: boolean;
  busy: boolean;
  plain?: boolean;
  variant?: "ghost" | "default";
}) {
  const button = useRef<HTMLButtonElement>(null);
  const active = busy || success;
  const wasBusy = useRef(false);
  useEffect(() => {
    const el = button.current;
    if (
      wasBusy.current &&
      !active &&
      el &&
      (el.form ?? el.closest("dialog,section,main"))?.querySelector(
        "[role=alert]:not(:empty),[aria-invalid=true]",
      )
    )
      shakeOnError(el);
    wasBusy.current = busy;
  }, [busy, active]);
  useEffect(() => {
    const el = button.current;
    if (!el || !active) return;
    const measure = () =>
      el.style.setProperty(
        "--action-radius",
        Math.min(el.offsetWidth, el.offsetHeight) / 2 + "px",
      );
    measure();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active]);
  const Root = plain ? "button" : Button;
  return (
    <Root
      {...props}
      ref={button}
      aria-busy={busy}
      disabled={disabled || active}
      data-action-state={busy ? "busy" : success ? "success" : "idle"}
    >
      <span className="action-label">{children}</span>
      <span className="sr-only" role="status" aria-live="polite">
        {success && !busy
          ? typeof document !== "undefined" &&
            document.documentElement.lang === "hi"
            ? "पूरा हुआ"
            : "Completed"
          : ""}
      </span>
      {busy ? (
        <span aria-hidden className="action-spinner" />
      ) : success ? (
        <span className="action-tick">
          <SuccessTick />
        </span>
      ) : null}
    </Root>
  );
}
export function CopyButton({
  value,
  onCopied,
  onFailure,
  ...props
}: Omit<ComponentProps<typeof AnimatedButton>, "success" | "busy" | "value"> & {
  value: string;
  onCopied: () => void;
  onFailure: () => void;
}) {
  const { success, mark } = useSuccess(),
    [busy, set] = useState(false);
  return (
    <AnimatedButton
      type="button"
      {...props}
      busy={busy}
      success={success}
      onClick={async () => {
        if (busy) return;
        set(true);
        mark(false);
        try {
          await navigator.clipboard.writeText(value);
          mark();
          onCopied();
        } catch {
          shakeOnError(document.activeElement);
          onFailure();
        } finally {
          set(false);
        }
      }}
    />
  );
}
export function shakeOnError(el?: Element | null) {
  if (!(el instanceof Element) || !enabled(el)) return;
  el.animate(
    [0, -4, 4, -3, 3, 0].map((x) => ({ translate: x + "px 0" })),
    { duration: timing.shake, easing: "ease-in-out" },
  );
}
