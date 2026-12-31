"use client";
import { themeWipe, useSwipe } from "@/app/transitions";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { useCopy, useIndia } from "@/i18n/copy";

import { LandingMotion, useEntrance } from "../motion";
import { CurtainLink as Link } from "@/app/transitions";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Menu, X, Moon, Sun, Plus, ArrowRight } from "lucide-react";
import { Button, useTheme } from "@pharmora/ui";
import { landingDestination } from "../(auth)/client";
const Session = createContext<string | null>(null);
export function Marketing({ children }: { children: ReactNode }) {
  const [url, set] = useState<string | null>(null);
  useEffect(() => {
    let revision = 0;
    function check() {
      if (document.hidden) return;
      const id = ++revision;
      landingDestination()
        .then((v) => {
          if (id !== revision) return;
          if (new URLSearchParams(location.search).get("launch") === "app")
            location.replace(v ?? "/login");
          else set(v);
        })
        .catch(() => {
          if (id === revision) set(null);
        });
    }
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      revision++;
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return (
    <Session.Provider value={url}>
      <MotionConfig reducedMotion="user">
        <LandingMotion />
        {children}
      </MotionConfig>
    </Session.Provider>
  );
}
export function Action({
  label = "Get started",
  inverse = false,
}: {
  label?: string;
  inverse?: boolean;
}) {
  const ui = useCopy();

  const url = useContext(Session);
  return (
    <Button
      asChild
      data-liquid="full"
      className={
        "action " + (inverse ? "wave-outline bg-white text-plum-900" : "")
      }
    >
      <Link prefetch={false} href={url || "/register"}>
        {!url
          ? ui(label)
          : url === "/onboarding"
            ? ui("Continue setup")
            : url === "/account/security"
              ? ui("Open account")
              : url.endsWith("/super-admin")
                ? ui("Open platform dashboard")
                : ui("Go to dashboard")}
        <ArrowRight size={17} />
      </Link>
    </Button>
  );
}
export function Brand() {
  return (
    <Link
      className="pharmora-brand inline-flex gap-2.5 items-center text-[1.4rem] font-bold tracking-tight"
      href="/"
    >
      <Plus
        strokeWidth={4}
        className="size-9 p-1 rounded-xl bg-primary text-white"
      />
      <strong>Pharmora</strong>
    </Link>
  );
}
const links = [
  ["features", "Features"],
  ["preview", "Preview"],
  ["how", "How it works"],
  ["faq", "FAQs"],
];
export function Navigation() {
  const ui = useCopy();

  const url = useContext(Session),
    [open, toggle] = useState(false),
    button = useRef<HTMLButtonElement>(null),
    { resolvedTheme, setTheme } = useTheme();
  const swipe = useSwipe({ up: () => toggle(false) });
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!button.current?.closest("header")?.contains(event.target as Node))
        toggle(false);
    };
    const desktop = matchMedia("(min-width:64rem)");
    const close = () => toggle(false);
    document.addEventListener("pointerdown", outside);
    desktop.addEventListener("change", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      desktop.removeEventListener("change", close);
    };
  }, [open]);
  const menu = (
    <>
      {links.map(([id, title]) => (
        <Link
          prefetch={false}
          key={id}
          onClick={() => toggle(false)}
          href={"#" + id}
        >
          {ui(title)}
        </Link>
      ))}
    </>
  );
  const actions = (
    <>
      {!url && (
        <Link
          className="action wave-outline sign-in-action"
          data-liquid="subtle"
          href="/login"
        >
          {ui("Sign in")}
        </Link>
      )}
      <Action />
    </>
  );
  return (
    <header
      className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur-lg"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          toggle(false);
          button.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
    >
      <nav
        aria-label={ui("Main")}
        className="wrap flex items-center justify-between h-[76px] text-sm font-semibold"
      >
        <Brand />
        <div className="hidden lg:flex items-center gap-7 text-secondary">
          {menu}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            aria-label={ui("Toggle theme")}
            data-wipe=""
            onClick={(e) =>
              themeWipe(e.currentTarget, () =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark"),
              )
            }
          >
            <Moon className="dark:hidden" size={20} />
            <Sun size={20} className="hidden dark:block" />
          </Button>
          <div className="hidden lg:flex items-center gap-5 ml-2">
            {actions}
          </div>
          <Button
            ref={button}
            aria-label={open ? ui("Close menu") : ui("Open menu")}
            aria-expanded={open}
            variant="ghost"
            className="lg:hidden"
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.nav
            {...swipe}
            aria-label={ui("Mobile")}
            onClick={(e) => {
              if ((e.target as Element).closest("a")) toggle(false);
            }}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full w-full bg-card shadow-xl p-5 grid text-sm font-semibold lg:hidden max-h-[75dvh] overflow-auto"
          >
            {menu}
            {actions}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function FAQIntro() {
  const { hindi } = useIndia(),
    ui = useCopy(),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current!;
    const fit = () =>
      box.toggleAttribute(
        "data-fits",
        box.offsetHeight + 120 < window.innerHeight,
      );
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    fit();
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  useEntrance(() => {
    const box = ref.current!;
    const art = box.querySelector("svg")!;
    const tl = gsap.timeline({
      scrollTrigger: { trigger: art, start: "top 94%", once: true },
    });
    tl.from(art.querySelectorAll("[data-bubble]"), {
      scale: 0.78,
      opacity: 0.15,
      transformOrigin: "center",
      duration: 0.62,
      stagger: 0.12,
      ease: "back.out(1.3)",
    }).from(
      art.querySelectorAll("[data-float]"),
      {
        y: 9,
        rotation: 5,
        transformOrigin: "center",
        stagger: 0.15,
        yoyo: true,
        repeat: 3,
        duration: 1.35,
        ease: "sine.inOut",
      },
      0.12,
    );
  });
  return (
    <div ref={ref} className="faq-intro">
      <div className="eyebrow">{ui("FAQs")}</div>
      <h2>{ui("Common questions")}</h2>
      <p>
        {hindi
          ? "फ़ार्मेसी सेटअप, इन्वेंटरी प्रबंधन और वेबसाइट प्रकाशन से जुड़े सवालों के जवाब यहाँ पाएँ।"
          : "Find answers about setting up your pharmacy, managing inventory and publishing your website with Pharmora."}
      </p>
      <svg
        className="faq-art"
        viewBox="0 0 360 172"
        fill="none"
        aria-hidden="true"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M34 114C52 18 285-3 324 87S59 185 34 114Z"
          fill="currentColor"
          opacity=".08"
          stroke="none"
        />
        <g data-bubble="">
          <path
            d="M87 25h104q19 0 19 19v52q0 19-19 19h-48l-36 26 5-26H87q-20 0-20-19V44q0-19 20-19Z"
            fill="var(--card)"
          />
          <path
            data-float=""
            d="M121 58c0-20 35-22 35-2 0 14-18 12-18 25m0 13v1"
            strokeWidth="7"
          />
        </g>
        <g data-bubble="">
          <path
            d="M191 66h71q17 0 17 16v33q0 16-17 16h-5l5 20-30-20h-41q-17 0-17-16V82q0-16 17-16Z"
            fill="var(--brand)"
            stroke="var(--brand)"
          />
          <path d="M227 83v31m-16-15h32" stroke="white" strokeWidth="10" />
        </g>
        <g data-float="">
          <path d="M288 44c1-15 23-14 23-1 0 10-12 9-12 18m0 10v1" />
          <path d="M26 70h22m-11-11v22" />
        </g>
        <g data-float="">
          <path d="M42 142l22-22a10 10 0 0 1 14 14l-22 22a10 10 0 0 1-14-14Zm11-11 14 14M228 35l23 12a9 9 0 0 0 8-16l-23-12a9 9 0 0 0-8 16Zm12 6 8-16" />
        </g>
      </svg>
      <div className="faq-help">
        <h3>{hindi ? "कोई और सवाल है?" : "Still have questions?"}</h3>
        <p>
          {hindi
            ? "खाता बनाकर अपनी फ़ार्मेसी का सेटअप शुरू करें।"
            : "Start with a guided setup for your pharmacy. You can save your draft and return later."}
        </p>
        <Action />
      </div>
    </div>
  );
}
function Answer({
  open,
  answer,
  id,
}: {
  open: boolean;
  answer: string;
  id: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!,
      content = el.firstElementChild!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => {
      el.style.height = open ? "auto" : "0px";
      gsap.set(content, { clearProps: "transform,opacity" });
    };
    if (reduced.matches) {
      finish();
      return;
    }
    if (!open && !el.offsetHeight) return;
    const tl = gsap.timeline({
      onComplete: () => {
        finish();
        ScrollTrigger.refresh();
      },
    });
    tl.to(
      el,
      { height: open ? "auto" : 0, duration: 0.34, ease: "power3.out" },
      0,
    );
    if (open)
      tl.fromTo(
        content,
        { y: -5, opacity: 0.2 },
        { y: 0, opacity: 1, duration: 0.24 },
        0.06,
      );
    else tl.to(content, { y: -5, opacity: 0, duration: 0.16 }, 0);
    const stop = () => {
      tl.kill();
      finish();
    };
    reduced.addEventListener("change", stop);
    return () => {
      tl.kill();
      reduced.removeEventListener("change", stop);
    };
  }, [open]);
  return (
    <div className="faq-answer" ref={ref} aria-hidden={!open} id={id}>
      <p>{answer}</p>
    </div>
  );
}
export function Questions({ items }: { items: string[][] }) {
  const [active, show] = useState(-1);
  return items.map(([q, a], i) => (
    <div key={q} className="faq-item" data-active={i === active}>
      <h3>
        <button
          type="button"
          aria-expanded={active === i}
          aria-controls={"a" + i}
          onClick={() => show(active === i ? -1 : i)}
        >
          {q}
          <span className="faq-sign" aria-hidden="true" />
        </button>
      </h3>
      <Answer id={"a" + i} answer={a} open={active === i} />
    </div>
  ));
}
