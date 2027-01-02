"use client";
import { inkMask, smokeField } from "./fluid";
import {
  useLayoutEffect,
  useEffect,
  useRef,
  type TouchEvent,
  type MouseEvent,
} from "react";
import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";
import { usePathname, useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import { enabled, timing } from "./effects";
import { shakeOnError } from "./action-motion";

let wipe: ViewTransition | undefined;

type Origin = { x: number; y: number };
let activation: { target: Element; point: Origin } | undefined;
function center(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
function captureOrigin(e: globalThis.MouseEvent) {
  if (!(e.target instanceof Element)) return;
  const target =
    e.target.closest("a,button,[role=link],[role=tab]") ?? e.target;
  const current = {
    target,
    point: e.detail === 0 ? center(target) : { x: e.clientX, y: e.clientY },
  };
  activation = current;
  window.setTimeout(() => {
    if (activation === current) activation = undefined;
  });
}
function origin(el: Element): Origin {
  if (
    activation &&
    (el.contains(activation.target) || activation.target.contains(el))
  )
    return activation.point;
  return el === document.body
    ? { x: innerWidth / 2, y: innerHeight / 2 }
    : center(el);
}
let sweep:
  | {
      path: string;
      finish: () => void;
      revealing: () => boolean;
      commit: () => void;
      fallback: () => void;
    }
  | undefined;
function stopSweep() {
  sweep?.finish();
}
function ready(path: string) {
  if (sweep && (sweep.path === path || path === location.pathname))
    sweep.commit();
}
export function usePreviewCurtain(page: string, preview: boolean) {
  useLayoutEffect(() => {
    if (preview) ready("preview:" + page);
  }, [page, preview]);
}
function internalAdmin(from: string, to: string) {
  const workspace = /^\/[1-9]\d{5}\/(?:super-)?admin(?:\/|$)/;
  return workspace.test(from) && workspace.test(to);
}

export function smoke(
  source: Element,
  path: string,
  go?: () => void,
  point = go ? origin(source) : origin(document.body),
) {
  if (
    path.startsWith("tab:") ||
    path.startsWith("preview:") ||
    (go && path === location.pathname)
  )
    return false;
  if (go && internalAdmin(location.pathname, path)) {
    stopSweep();
    return false;
  }
  if (go && sweep) {
    if (!sweep.revealing()) return true;
    stopSweep();
  }
  stopSweep();
  if (!enabled(source) || wipe || document.hidden) return false;
  const layer = document.createElement("canvas");
  layer.className = "navigation-smoke";
  layer.style.pointerEvents = "auto";
  layer.setAttribute("aria-hidden", "true");
  let draw: ReturnType<typeof smokeField>;
  try {
    draw = smokeField(layer, point, source);
  } catch {
    return false;
  }
  if (!draw) return false;
  if (typeof layer.showPopover === "function") layer.popover = "manual";
  document.body.append(layer);
  try {
    if (layer.popover) layer.showPopover();
  } catch {
    layer.removeAttribute("popover");
  }
  const start = performance.now();
  let frame = 0,
    timer = 0,
    dispatched = false,
    exitAt = 0,
    last = 0;
  function finish() {
    if (sweep !== swap) return;
    sweep = undefined;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    layer.remove();
    layer.width = layer.height = 0;
  }
  function commit() {
    if (sweep !== swap || !dispatched || exitAt) return;
    layer.style.pointerEvents = "none";
    exitAt = performance.now();
  }
  function navigate() {
    if (dispatched) return;
    dispatched = true;
    clearTimeout(timer);
    timer = window.setTimeout(finish, timing.navigationTimeout);
    try {
      go?.();
    } catch (e) {
      finish();
      throw e;
    }
  }
  function fallback() {
    finish();

    if (!dispatched) {
      dispatched = true;
      go?.();
    }
  }
  const swap = {
    path,
    commit,
    finish,
    fallback,
    revealing: () => exitAt !== 0,
  };
  sweep = swap;
  function paint(now: number) {
    if (sweep !== swap) return;
    const exit = exitAt !== 0;
    const p = exit
      ? Math.min(1, Math.max(0, (now - exitAt) / 690))
      : go
        ? Math.max(0, Math.min(1, (now - start) / 640))
        : 1;
    if (!dispatched || exit || now - last > 85) {
      try {
        draw!(p, (now - start) / 1000, exit);
      } catch {
        fallback();
        return;
      }
      last = now;
    }
    if (exit && p === 1) {
      finish();
      return;
    }
    if (!exit && p === 1) navigate();
    if (sweep === swap) frame = requestAnimationFrame(paint);
  }
  timer = window.setTimeout(fallback, 2000);
  paint(start);
  return true;
}
// Existing imports keep their names while sharing the smoke implementation.
export const curtain = smoke;
export function redirectAfterAction(el: Element | null, url: string) {
  stopSweep();
  const go = () => location.replace(url);
  if (!smoke(el ?? document.body, new URL(url, location.href).pathname, go))
    go();
}

// Tabs update synchronously. The shared underline follows the selected tab.
export function captureTab() {
  return (_id: string, change: () => void) => change();
}
export function swashTab(_source: Element, _id: string, change: () => void) {
  change();
}

function PendingLink() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden aria-hidden data-pending-link="" /> : null;
}
export function CurtainLink({
  onClick,
  onNavigate,
  ...props
}: ComponentProps<typeof Link>) {
  const router = useRouter();
  const anchor = useRef<HTMLAnchorElement>(null);
  return (
    <Link
      {...props}
      ref={anchor}
      onClick={onClick}
      onNavigate={(event) => {
        let cancelled = false;
        onNavigate?.({
          preventDefault() {
            cancelled = true;
            event.preventDefault();
          },
        });
        const a = anchor.current;
        if (
          cancelled ||
          !a ||
          a.origin !== location.origin ||
          a.hasAttribute("download") ||
          (a.target && a.target !== "_self")
        )
          return;
        const drawer = a.closest<HTMLDialogElement>("dialog[data-drawer]");
        const { pathname, hash, search } = a;
        if (pathname === location.pathname || hash) {
          drawer?.close();
          if (!hash && search === location.search && sweep?.path === pathname)
            event.preventDefault();
          else if (sweep?.path !== pathname) stopSweep();
          return;
        }
        const href = pathname + search + hash;
        if (
          curtain(a, pathname, () => {
            drawer?.close();
            const options = { scroll: props.scroll };
            if (props.replace) router.replace(href, options);
            else router.push(href, options);
          })
        ) {
          event.preventDefault();
        } else {
          drawer?.close();
        }
      }}
    >
      {props.children}
      {props["aria-current"] !== undefined || props["aria-label"] ? (
        <PendingLink />
      ) : null}
    </Link>
  );
}
export function themeWipe(button: HTMLElement, change: () => void) {
  const root = document.documentElement;
  if (wipe) return;
  if (sweep?.revealing()) stopSweep();
  if (sweep) return;
  if (
    !document.startViewTransition ||
    !enabled(button) ||
    !CSS.supports("mask-image", "none")
  ) {
    change();
    return;
  }
  let mask: ReturnType<typeof inkMask>;
  try {
    mask = inkMask(center(button));
  } catch {
    change();
    return;
  }
  if (!mask) {
    change();
    return;
  }
  const { url, size, frameset } = mask;
  root.style.setProperty("--ink-sheet", "url(" + url + ")");
  root.style.setProperty("--ink-size", size);
  root.dataset.wiping = "";
  button.dataset.swapping = "";
  let changed = false;
  function apply() {
    if (!changed) {
      changed = true;
      flushSync(change);
    }
  }
  function cleanup() {
    delete root.dataset.wiping;
    delete button.dataset.swapping;
    root.style.removeProperty("--ink-sheet");
    root.style.removeProperty("--ink-size");
    wipe = undefined;
  }
  try {
    const transition = document.startViewTransition(apply);
    wipe = transition;
    void transition.ready
      .then(() => {
        root.animate(frameset, {
          pseudoElement: "::view-transition-new(root)",
          duration: timing.wipe,
          fill: "forwards",
        });
      })
      .catch(() => transition.skipTransition());
    void transition.finished
      .catch(() => {})
      .finally(() => {
        cleanup();
        apply();
      });
  } catch {
    cleanup();
    apply();
  }
}
export function CurtainTransition() {
  const path = usePathname();
  const route = useRef(path);
  useLayoutEffect(() => {
    route.current = path;

    ready(path);
  }, [path]);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function changeMotion() {
      if (!motion.matches) return;
      wipe?.skipTransition();
      sweep?.fallback();
    }
    motion.addEventListener("change", changeMotion);
    let invalid = false;
    function pop() {
      if (
        route.current === location.pathname ||
        internalAdmin(route.current, location.pathname)
      ) {
        stopSweep();
        return;
      }
      curtain(
        document.querySelector("[data-reduce=true], [data-site]") ||
          document.body,
        location.pathname,
      );
    }
    function failure(e: Event) {
      if (invalid || !(e.target instanceof HTMLElement)) return;
      invalid = true;
      shakeOnError(e.target);
      queueMicrotask(() => (invalid = false));
    }
    document.addEventListener("click", captureOrigin, true);
    document.addEventListener("invalid", failure, true);

    window.addEventListener("popstate", pop, true);
    window.addEventListener("pagehide", stopSweep);

    return () => {
      document.removeEventListener("click", captureOrigin, true);
      document.removeEventListener("invalid", failure, true);

      window.removeEventListener("popstate", pop, true);
      window.removeEventListener("pagehide", stopSweep);
      motion.removeEventListener("change", changeMotion);
      stopSweep();
    };
  }, []);
  return null;
}
type Direction = "left" | "right" | "down" | "up";
export function useSwipe(actions: Partial<Record<Direction, () => void>>) {
  const start = useRef<{ x: number; y: number; at: number } | null>(null),
    until = useRef(0);
  return {
    onTouchStart(e: TouchEvent) {
      start.current = null;
      if (
        e.touches.length !== 1 ||
        (e.target as Element).closest(
          "a,button,input,select,textarea,table,[contenteditable],[role=slider]",
        )
      )
        return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (x > 28 && x < innerWidth - 28 && !window.getSelection()?.toString())
        start.current = { x, y, at: performance.now() };
    },
    onTouchCancel() {
      start.current = null;
    },
    onTouchMove(e: TouchEvent) {
      const p = start.current;
      if (!p) return;
      const t = e.touches[0];
      if (
        e.touches.length !== 1 ||
        (!actions.down &&
          !actions.up &&
          Math.abs(t.clientY - p.y) > 18 &&
          Math.abs(t.clientY - p.y) > Math.abs(t.clientX - p.x))
      )
        start.current = null;
    },
    onTouchEnd(e: TouchEvent) {
      const p = start.current;
      start.current = null;
      if (!p || e.touches.length || window.getSelection()?.toString()) return;
      const dx = e.changedTouches[0].clientX - p.x,
        dy = e.changedTouches[0].clientY - p.y;
      const x = Math.abs(dx),
        y = Math.abs(dy),
        distance = Math.max(x, y);
      if (
        distance < 58 ||
        distance < Math.min(x, y) * 1.7 ||
        distance / (performance.now() - p.at) < 0.18
      )
        return;
      const action =
        actions[x > y ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up"];
      if (action) {
        until.current = performance.now() + 350;
        action();
      }
    },
    onClickCapture(e: MouseEvent) {
      if (e.detail && performance.now() < until.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}
