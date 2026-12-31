"use client";
import { gsap } from "gsap";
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
function revealIncoming({ x, y }: Origin, duration: number) {
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  const at = "px at " + x + "px " + y + "px)";
  return document.documentElement.animate(
    [{ clipPath: "circle(0" + at }, { clipPath: "circle(" + radius + at }],
    {
      duration,
      easing: timing.wave,
      pseudoElement: "::view-transition-new(root)",
    },
  );
}

type Swap = {
  path: string;
  ready: boolean;
  covered: boolean;
  finish: () => void;
  fallback: () => void;
  commit: () => void;
};
let sweep: Swap | undefined;
function stopSweep() {
  sweep?.finish();
}
function ready(path: string) {
  if (sweep?.path === path) sweep.commit();
}
export function usePreviewCurtain(page: string, preview: boolean) {
  useLayoutEffect(() => {
    if (preview) ready("preview:" + page);
  }, [page, preview]);
}

function exitVector(source: Element, { x, y }: Origin) {
  const drawer = source.closest("[data-drawer]")?.getAttribute("data-drawer");
  const nav = source.closest("nav,aside")?.getBoundingClientRect();
  const horizontal = (xPercent: number) => ({ xPercent, yPercent: 0 });
  const vertical = (yPercent: number) => ({ xPercent: 0, yPercent });
  if (drawer) return horizontal(drawer === "left" ? 101 : -101);
  if (source.closest("header")) return vertical(101);
  if (source.closest("footer")) return vertical(-101);
  if (nav && nav.height > nav.width)
    return horizontal(x < innerWidth / 2 ? 101 : -101);
  if (nav && nav.width > nav.height)
    return vertical(y < innerHeight / 2 ? 101 : -101);
  return Math.min(x, innerWidth - x) < Math.min(y, innerHeight - y)
    ? horizontal(x < innerWidth / 2 ? 101 : -101)
    : vertical(y < innerHeight / 2 ? 101 : -101);
}

export function curtain(
  source: Element,
  path: string,
  go?: () => void,
  point = go ? origin(source) : { x: innerWidth / 2, y: innerHeight / 2 },
) {
  if (
    internal(path) ||
    internal(location.pathname) ||
    source.closest(".workspace") ||
    path.startsWith("preview:") ||
    path.startsWith("tab:") ||
    (go && path === location.pathname)
  ) {
    stopSweep();
    return false;
  }
  const pharmacy =
    !!source.closest("[data-site][data-public]") ||
    (!go && !!document.querySelector("[data-site][data-public]"));
  const duration = pharmacy ? 0.15 : 0.19;
  if (go && sweep?.path === path) return true;
  const covered = sweep?.covered;
  stopSweep();
  if (
    !enabled(source) ||
    wipe ||
    !CSS.supports("clip-path", "circle(1px at 0 0)")
  )
    return false;
  const exit = exitVector(source, point);
  const layer = document.createElement("div");
  layer.className = "navigation-curtain";
  const site = source.closest("[data-site][data-public]");
  if (site) {
    const brand = getComputedStyle(site).getPropertyValue("--brand").trim();
    if (CSS.supports("color", brand))
      layer.style.backgroundColor =
        "color-mix(in srgb," + brand + " 85%, var(--curtain))";
  }
  layer.setAttribute("aria-hidden", "true");
  if (typeof layer.showPopover === "function") layer.popover = "manual";
  document.body.append(layer);
  // A manual popover also covers modal drawers and full-screen Studio dialogs.
  if (layer.popover) {
    try {
      layer.showPopover();
    } catch {
      layer.removeAttribute("popover");
    }
  }
  let timer: number | undefined;
  let frame: number | undefined;

  let dispatched = false;
  function finish() {
    if (sweep !== swap) return;
    sweep = undefined;
    clearTimeout(timer);
    if (frame !== undefined) cancelAnimationFrame(frame);

    gsap.killTweensOf(layer);
    layer.remove();
  }
  function commit() {
    if (sweep !== swap || !dispatched || frame !== undefined || swap.ready)
      return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (sweep !== swap) return;
      clearTimeout(timer);
      swap.ready = true;
      swap.covered = false;
      gsap.to(layer, {
        ...exit,
        duration: duration,
        ease: "power2.inOut",
        onComplete: finish,
      });
    });
  }
  const swap: Swap = {
    path,
    ready: false,
    covered: false,
    commit,
    finish,
    fallback() {
      if (sweep !== swap) return;
      finish();
      if (!dispatched) go?.();
    },
  };
  sweep = swap;
  function navigate() {
    if (sweep !== swap || dispatched) return;
    layer.style.clipPath = "none";
    swap.covered = true;
    dispatched = true;
    timer = window.setTimeout(finish, timing.navigationTimeout);
    try {
      go?.();
    } catch (error) {
      finish();
      throw error;
    }
  }
  // History traversal is already underway by popstate. Mask it synchronously.
  if (!go || covered) navigate();
  else {
    const { x, y } = point;
    const radius =
      Math.ceil(
        Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)),
      ) + 2;
    const at = "px at " + x + "px " + y + "px)";
    gsap.fromTo(
      layer,
      { clipPath: "circle(0" + at },
      {
        clipPath: "circle(" + radius + at,
        duration: duration,
        ease: "power2.inOut",
        onComplete: navigate,
      },
    );
  }
  return true;
}

// Tabs update synchronously. The shared underline follows the selected tab.
export function captureTab() {
  return (_id: string, change: () => void) => change();
}
export function swashTab(_source: Element, _id: string, change: () => void) {
  change();
}

function internal(path: string) {
  return /^\/(?:[^/]+\/(?:admin|super-admin)|account|onboarding|super-admin)(?:\/|$)/.test(
    path,
  );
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
        if (
          pathname === location.pathname ||
          hash ||
          internal(pathname) ||
          internal(location.pathname)
        ) {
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
  if (sweep) {
    change();
    return;
  }
  if (wipe) {
    wipe.skipTransition();
    change();
    return;
  }
  if (!document.startViewTransition || !enabled(button)) {
    change();
    return;
  }
  const point = center(button);
  root.dataset.wiping = "";
  button.dataset.swapping = "";
  let changed = false;
  try {
    wipe = document.startViewTransition(() => {
      if (!changed) flushSync(change);
      changed = true;
    });
    void wipe.ready
      .then(() => {
        revealIncoming(point, timing.wipe);
      })
      .catch(() => {});
    void wipe.finished
      .catch(() => {
        if (!changed) change();
      })
      .finally(() => {
        delete root.dataset.wiping;
        delete button.dataset.swapping;
        wipe = undefined;
      });
  } catch {
    delete root.dataset.wiping;
    delete button.dataset.swapping;
    if (!changed) change();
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
      sweep?.fallback();
    }
    motion.addEventListener("change", changeMotion);
    let invalid = false;
    function pop() {
      if (internal(route.current) || route.current === location.pathname) {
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
