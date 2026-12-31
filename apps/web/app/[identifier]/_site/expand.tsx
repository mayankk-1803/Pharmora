"use client";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight, Maximize2, X } from "lucide-react";
import { useSwipe } from "../../transitions";
import { Card } from "@pharmora/ui";
import { useIndia } from "@/i18n/copy";
import {
  enabled,
  intensity,
  presence,
  scrollReveal,
  timing,
} from "../../effects";

export const InDetail = createContext(false);
const Selection = createContext({
  active: "",
  select: (_key: string) => {},
  name: "",
  phone: "",
});
export function CardGroup({
  children,
  name,
  phone,
  preview,
  initial = "",
}: {
  children: ReactNode;
  name: string;
  phone: string;
  preview: boolean;
  initial?: string;
}) {
  const [active, set] = useState(initial);
  useEffect(() => {
    if (preview) return;
    const sync = () => set(location.hash.slice(1));
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, [preview]);
  function select(key: string) {
    if (!preview) {
      if (key) {
        if (active.startsWith("detail-")) {
          const fromList = history.state?.pharmoraDetail === active;
          history.replaceState(
            fromList ? { pharmoraDetail: key } : null,
            "",
            "#" + key,
          );
        } else history.pushState({ pharmoraDetail: key }, "", "#" + key);
      } else if (history.state?.pharmoraDetail === active) {
        history.back();
        return;
      } else
        history.replaceState(null, "", location.pathname + location.search);
    }
    set(key);
  }
  return (
    <Selection.Provider value={{ active, select, name, phone }}>
      {children}
    </Selection.Provider>
  );
}
export function useCardFlip(
  root: { current: HTMLElement | null },
  page: string,
) {
  useEffect(() => {
    const site = root.current;
    if (!site) return;
    const seen = new Set<string>();
    let cleanup: (() => void) | undefined;
    function refresh() {
      cleanup?.();
      const cards = Array.from(
        site!.querySelectorAll<HTMLElement>("[data-expand]"),
      ).filter((el) => !seen.has(el.dataset.expand!));
      cleanup = scrollReveal(cards, (el, i) => {
        seen.add((el as HTMLElement).dataset.expand!);
        if (el.matches(":focus-within") || el.querySelector("dialog[open]"))
          return;
        return presence(
          el,
          {
            opacity: 0,
            transform:
              "perspective(1000px) translateY(16px) rotateY(" +
              intensity().angle +
              "deg)",
          },
          timing.flip,
          i * timing.stagger,
        );
      });
    }
    refresh();
    const observer = new MutationObserver((records) => {
      if (
        records.some((r) =>
          Array.from(r.addedNodes).some(
            (n) =>
              n instanceof Element &&
              (n.matches("[data-expand]") || n.querySelector("[data-expand]")),
          ),
        )
      )
        refresh();
    });
    observer.observe(site, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cleanup?.();
    };
  }, [root, page]);
}
export function ExpandingCard({
  children,
  label,
  code,
  className,
  home = false,
  credential = false,
  previous = false,
  next = false,
  summary,
  actionLabel,
  group = false,
  explicit = false,
}: {
  children: ReactNode;
  label: string;
  code: string;
  className: string;
  home?: boolean;
  credential?: boolean;
  previous?: boolean;
  next?: boolean;
  summary?: ReactNode;
  actionLabel?: string;
  group?: boolean;
  explicit?: boolean;
}) {
  const { active, select, name, phone } = useContext(Selection);
  const { hindi } = useIndia();
  const key = "detail-" + code + (group ? "" : "-" + encodeURIComponent(label));
  const open = active === key;
  const switching = !open && active.startsWith("detail-");
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [mounted, mount] = useState(false);
  const progress = useRef(0);
  if (open && !mounted) mount(true);
  useLayoutEffect(() => {
    const el = dialog.current,
      button = trigger.current;

    if (!el || !button) return;
    if (!mounted) return;
    el.toggleAttribute("data-closing", !open);
    if (open && !el.open) {
      progress.current = 0;
      if (typeof el.showModal !== "function") {
        el.setAttribute("open", "");
        el.querySelector("button")?.focus();
      } else {
        el.querySelectorAll("details").forEach((d) => (d.open = true));
        el.showModal();
        el.scrollTop = 0;
        el.querySelector(".sheet-body")?.scrollTo(0, 0);
      }
    }
    function finish() {
      el!.close?.();
      if (!switching) {
        button!.focus({ preventScroll: true });
        const box = button!.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight)
          button!.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
      mount(false);
    }
    if (switching) el.close?.();
    if (switching || !enabled(el)) {
      if (!open) {
        const id = requestAnimationFrame(finish);
        return () => cancelAnimationFrame(id);
      }
      return;
    }
    const a = button.parentElement!.getBoundingClientRect(),
      b = el.getBoundingClientRect();
    const x = a.left + a.width / 2 - b.left - b.width / 2,
      y = a.top + a.height / 2 - b.top - b.height / 2;
    const anim = el.animate(
      [
        {
          opacity: 0.35,
          borderRadius: getComputedStyle(button.parentElement!).borderRadius,
          transform:
            "translate(" +
            x +
            "px," +
            y +
            "px) scale(" +
            Math.min(1, a.width / b.width) +
            "," +
            Math.min(1, a.height / b.height) +
            ")",
        },
        {
          opacity: 1,
          transform: "none",
          borderRadius: getComputedStyle(el).borderRadius,
        },
      ],
      {
        duration: !home && code.startsWith("medicine") ? 280 : timing.expand,
        easing: "cubic-bezier(.33,0,.2,1)",
        fill: "both",
      },
    );
    if (!open && progress.current === 0) {
      anim.cancel();
      const id = requestAnimationFrame(finish);
      return () => cancelAnimationFrame(id);
    }
    anim.currentTime = progress.current;
    anim.playbackRate = open ? 1 : -1.12;
    anim.play();
    anim.onfinish = () => {
      if (!open) finish();
      else anim.effect?.updateTiming({ fill: "none" });
    };
    return () => {
      progress.current = Number(anim.currentTime ?? 0);
      anim.onfinish = null;
      anim.cancel();
    };
  }, [open, mounted, switching, home, code]);
  const Root = home ? Card : "article";
  const swipe = useSwipe({ down: () => select("") });
  function step(forward: boolean) {
    const card = trigger.current?.parentElement;
    const adjacent = forward
      ? card?.nextElementSibling
      : card?.previousElementSibling;
    const target = adjacent?.getAttribute("data-expand");
    if (target?.startsWith("detail-medicine")) select(target);
  }
  const browse = useSwipe({
    left: next ? () => step(true) : undefined,
    right: previous ? () => step(false) : undefined,
  });
  const action = actionLabel ?? (hindi ? "विवरण देखें" : "View details");
  return (
    <Root
      className={className}
      data-credential={credential ? "" : undefined}
      data-expand={key}
      onClick={(e) => {
        if (
          explicit ||
          (e.target as Element).closest(
            "button,a,details,dialog,input,select,textarea,label",
          ) ||
          window.getSelection()?.toString()
        )
          return;
        trigger.current?.click();
      }}
    >
      {summary ?? children}
      <button
        ref={trigger}
        data-liquid="subtle"
        className="expand-trigger wave-outline"
        type="button"
        aria-haspopup="dialog"
        aria-label={action + " · " + label}
        onClick={() => select(key)}
      >
        <Maximize2 size={15} />
        {action}
      </button>
      {mounted && (
        <dialog
          className="record-sheet"
          data-group={group || undefined}
          data-medicine={code.startsWith("medicine") || undefined}
          ref={dialog}
          aria-label={label}
          onCancel={(e) => {
            e.preventDefault();
            select("");
          }}
        >
          <>
            <div {...swipe} className="sheet-toolbar" data-dismiss="">
              <strong>{name}</strong>
              <button type="button" onClick={() => select("")}>
                <X size={18} />
                {hindi ? "बंद करें" : "Close"}
              </button>
            </div>
            <InDetail.Provider value={true}>
              <div {...browse} className="sheet-body">
                {children}
              </div>
            </InDetail.Provider>
            {(next || previous) && (
              <div className="sheet-steps">
                <button
                  type="button"
                  disabled={!previous}
                  onClick={() => step(false)}
                >
                  <ArrowLeft size={17} aria-hidden />{" "}
                  {hindi ? "पिछली दवा" : "Previous medicine"}
                </button>
                <button
                  type="button"
                  disabled={!next}
                  onClick={() => step(true)}
                >
                  {hindi ? "अगली दवा" : "Next medicine"}{" "}
                  <ArrowRight size={17} aria-hidden />
                </button>
              </div>
            )}
            {phone && !code.startsWith("medicine") && (
              <a
                className="sheet-phone"
                href={"tel:" + phone.replace(/[^+0-9]/g, "")}
              >
                {hindi ? "फ़ार्मेसी को कॉल करें" : "Call pharmacy"} · {phone}
              </a>
            )}
          </>
        </dialog>
      )}
    </Root>
  );
}
