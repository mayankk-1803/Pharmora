"use client";
import { useCopy } from "@/i18n/copy";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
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
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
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
      className={"action " + (inverse ? "bg-white text-blue-900" : "")}
    >
      <a href={url || "/register"}>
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
      </a>
    </Button>
  );
}
export function Brand() {
  return (
    <Link
      className="inline-flex gap-2.5 items-center text-[1.4rem] font-bold tracking-tight"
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
  const menu = (
    <>
      {links.map(([id, title]) => (
        <a key={id} onClick={() => toggle(false)} href={"#" + id}>
          {ui(title)}
        </a>
      ))}
    </>
  );
  const actions = (
    <>
      {!url && <Link href="/login">{ui("Sign in")}</Link>}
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
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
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
            aria-label={ui("Mobile")}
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
export function Reveal({
  children,
  index = 0,
}: {
  children: ReactNode;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ y: 14 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.42, delay: index * 0.045 }}
    >
      {children}
    </motion.div>
  );
}
export function Questions({ items }: { items: string[][] }) {
  const ui = useCopy();

  const [active, show] = useState(-1);
  return items.map(([q, a], i) => (
    <div key={q} className="border-b">
      <h3>
        <button
          aria-expanded={i === active}
          aria-controls={"a" + i}
          onClick={() => show(i === active ? -1 : i)}
          className="flex w-full items-center gap-4 justify-between text-left py-5 font-semibold cursor-pointer"
        >
          {ui(q)}
          <Plus
            className={
              "shrink-0 transition-transform " +
              (active === i ? "rotate-45" : "")
            }
            size={20}
          />
        </button>
      </h3>
      <div
        id={"a" + i}
        className={
          "grid transition-[grid-template-rows] " +
          (active === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
        }
        aria-hidden={active !== i}
      >
        <div className="overflow-hidden">
          <p className="pb-6">{ui(a)}</p>
        </div>
      </div>
    </div>
  ));
}
