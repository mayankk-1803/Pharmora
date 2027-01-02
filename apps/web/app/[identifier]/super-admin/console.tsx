"use client";
import { Assistance, Catalogue } from "../assistance";
import { Button } from "@pharmora/ui";
import { message } from "@/app/errors";
import { LoadingLayout } from "@/app/loading-layout";

import { themeWipe, useSwipe } from "@/app/transitions";

import dynamic from "next/dynamic";
const Analytics = dynamic(
  () => import("../_reports/analytics").then((m) => m.Analytics),
  { loading: () => <LoadingLayout path="analytics" /> },
);
import { useRef, useEffect, useState, useCallback } from "react";
import { CurtainLink as Link } from "@/app/transitions";
import {
  Menu,
  X,
  LayoutDashboard,
  Building2,
  Users,
  Globe,
  ClipboardCheck,
  History,
  Settings,
  PanelLeft,
  Plus,
  Sun,
  Moon,
  Activity,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { Counter } from "../../motion";
import { Card, useTheme } from "@pharmora/ui";
import { useCopy, useIndia } from "@/i18n/copy";
import { api, destination, type Profile } from "../../(auth)/client";
import {
  pages,
  action,
  type Section,
  type Call,
  type Summary,
  type Health,
} from "./model";
import { Records } from "./records";
const icons = [
  LayoutDashboard,
  Building2,
  Users,
  Globe,
  ClipboardCheck,
  History,
  Settings,
];
export function Console({ code, section }: { code: string; section: Section }) {
  const ui = useCopy(),
    { resolvedTheme, setTheme } = useTheme(),
    base = "/" + code + "/super-admin";
  const drawer = useRef<HTMLDialogElement>(null);
  const swipe = useSwipe({ left: () => drawer.current?.close() });
  useEffect(() => {
    const desktop = matchMedia("(min-width:64rem)");
    const close = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  const [verified, verify] = useState<Section>();
  const [user, set] = useState<Profile>(),
    [failed, fail] = useState(""),
    [small, toggle] = useState(false),
    [refresh, again] = useState(0);
  useEffect(() => {
    let generation = 0;
    const load = async () => {
      const seq = ++generation;
      fail("");
      if (document.hidden) return;
      try {
        const p: Profile = await api("me");
        if (generation !== seq) return;
        if (p.platformRole !== "SUPER_ADMIN" || destination(p) !== base) {
          location.replace(destination(p));
          return;
        }
        set((prev) => (prev?.id === p.id ? prev : p));
        verify(section);
      } catch (cause) {
        if (generation === seq) {
          fail(message(cause));
        }
      }
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void load();
    };
    void load();
    document.addEventListener("visibilitychange", load);
    window.addEventListener("pageshow", restore);
    return () => {
      generation++;
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("pageshow", restore);
    };
  }, [base, refresh, section]);
  const call = useCallback(
    async <T,>(path: string, body?: unknown): Promise<T> => {
      if (!user) throw Error();
      return api("admin/" + path, body ? "POST" : "GET", body, true, user.id, {
        platformCode: code,
      });
    },
    [code, user],
  );
  if (!user)
    return (
      <main className="max-w-xl mx-auto p-8">
        {failed ? (
          <button className={action} onClick={() => again((v) => v + 1)}>
            {failed} {ui("Retry")}
          </button>
        ) : (
          <LoadingLayout path={section ? "admin/" + section : "dashboard"} />
        )}
      </main>
    );
  const navigation = (
    <nav aria-label={ui("Platform navigation")} className="grid gap-2">
      {pages.map((p, i) => {
        const Icon = icons[i];
        return (
          <Link
            key={p.path}
            aria-label={ui(p.label)}
            title={ui(p.label)}
            aria-current={section === p.path ? "page" : undefined}
            className={
              "flex items-center gap-3 rounded-xl px-3 min-h-12 text-sm font-semibold " +
              (p.path === section
                ? "bg-primary text-white"
                : "hover:bg-muted text-secondary")
            }
            href={base + (p.path ? "/" + p.path : "")}
          >
            <Icon size={19} />
            <span className={small ? "lg:hidden" : ""}>{ui(p.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
  return (
    <div className="workspace platform lg:flex min-h-dvh">
      <aside
        className={
          "bg-card border-b lg:border-r lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto shrink-0 p-3 " +
          (small ? "lg:w-20" : "lg:w-64")
        }
      >
        <div className="flex items-center gap-2 px-1 lg:pb-3">
          <button
            aria-label={ui("Open menu")}
            className="grid size-11 place-items-center lg:hidden"
            onClick={() => drawer.current?.showModal()}
          >
            <Menu />
          </button>
          <Plus
            className={
              "size-9 bg-primary rounded-xl p-1 text-white " +
              (small ? "lg:hidden" : "")
            }
            strokeWidth={4}
          />
          <strong
            className={"text-xl tracking-tight " + (small ? "lg:hidden" : "")}
          >
            Pharmora
          </strong>
          <button
            aria-label={ui("Toggle sidebar")}
            className="hidden lg:grid place-items-center size-11 rounded-xl hover:bg-muted ml-auto"
            onClick={() => toggle(!small)}
          >
            <PanelLeft size={19} />
          </button>
        </div>
        <div className="hidden lg:block">{navigation}</div>
        <dialog
          ref={drawer}
          data-drawer="left"
          {...swipe}
          aria-label={ui("Platform navigation")}
          className="m-0 h-dvh max-h-none w-72 bg-card text-foreground p-3"
          onClick={(e) => {
            if (e.currentTarget === e.target) e.currentTarget.close();
          }}
        >
          <button
            className="ml-auto grid size-11 place-items-center"
            aria-label={ui("Close menu")}
            onClick={() => drawer.current?.close()}
          >
            <X />
          </button>
          {navigation}
        </dialog>
      </aside>
      <main className="flex-1 min-w-0 max-w-[1520px] mx-auto p-4 md:p-8 space-y-6">
        <header className="flex flex-wrap gap-3 items-center">
          <div className="mr-auto">
            <p className="text-xs font-semibold text-secondary flex items-center gap-2">
              <ShieldCheck size={16} />
              <Link href={base}>{ui("Platform administrator")}</Link> /{" "}
              {ui(pages.find((p) => p.path === section)!.label)}
            </p>
            <h1 className="mt-2 text-2xl md:text-3xl font-bold tracking-tight">
              {ui(pages.find((p) => p.path === section)!.label)}
            </h1>
          </div>
          <Link
            className="text-sm font-semibold underline underline-offset-4"
            href="/account/security"
          >
            {user.fullName}
          </Link>
          <button
            aria-label={ui("Toggle theme")}
            className={action}
            data-wipe=""
            onClick={(e) =>
              themeWipe(e.currentTarget, () =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark"),
              )
            }
          >
            {resolvedTheme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            className={action}
            aria-label={ui("Refresh")}
            onClick={() => again((v) => v + 1)}
          >
            <RefreshCw size={17} />
          </button>
        </header>
        <div key={section} data-workspace-page="" className="space-y-6">
          {verified !== section ? (
            <LoadingLayout path={section ? "admin/" + section : "dashboard"} />
          ) : section === "" || section === "settings" ? (
            <Overview call={call} settings={section === "settings"} />
          ) : (
            <Records call={call} user={user.id} section={section} />
          )}
        </div>
      </main>
    </div>
  );
}
function Overview({ call, settings }: { call: Call; settings: boolean }) {
  const ui = useCopy(),
    india = useIndia();
  const [attempt, retry] = useState(0);
  const [summary, set] = useState<Summary>(),
    [failed, fail] = useState("");
  useEffect(() => {
    let live = true;
    const request = settings
      ? call<Health>("health").then((health) => ({
          health,
          metrics: {},
          activity: [],
        }))
      : call<Summary>("overview");
    request
      .then((v) => {
        if (live) set(v);
      })
      .catch((cause) => {
        if (live) fail(message(cause));
      });
    return () => {
      live = false;
    };
  }, [call, settings, attempt]);
  if (failed)
    return (
      <div className="problem" role="alert">
        {failed}{" "}
        <Button
          onClick={() => {
            fail("");
            retry((n) => n + 1);
          }}
        >
          {ui("Retry")}
        </Button>
      </div>
    );
  if (!summary)
    return <LoadingLayout path={settings ? "admin/settings" : "dashboard"} />;
  return (
    <>
      <section className="rounded-3xl p-6 bg-gradient-to-br from-plum-950 to-plum-700 text-white flex flex-wrap items-center gap-5">
        <div className="mr-auto">
          <h2 className="font-semibold flex gap-2 items-center">
            <Activity />
            {ui("Infrastructure health")}
          </h2>
          <p className="text-sm mt-2 text-plum-100">
            {india.stamp(summary.health.checkedAt)}
          </p>
        </div>
        {(["database", "redis"] as const).map((k) => (
          <div
            key={k}
            className="rounded-xl border border-white/20 px-4 py-3 text-sm"
          >
            <strong>{k === "database" ? "MongoDB Atlas" : "Redis"}</strong>
            <p className="flex items-center gap-2">
              <span
                className={
                  "size-2 rounded-full " +
                  (summary.health[k] ? "bg-emerald-300" : "bg-amber-300")
                }
              />
              {ui(summary.health[k] ? "Connected" : "Unavailable")}
            </p>
          </div>
        ))}
      </section>
      {settings ? (
        <Card className="p-6 space-y-4">
          <h2 className="font-bold">{ui("Account security")}</h2>
          <p>
            {ui("Manage your password, active sessions and sign-out options.")}
          </p>
          <Link href="/account/security" className="underline">
            {ui("Manage account")}
          </Link>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 rounded-2xl p-5 bg-card">
            {Object.entries(summary.metrics).map(([k, v]) => (
              <div key={k} className="pl-4 border-l-2 border-primary/40">
                <p className="text-sm text-secondary">{ui(k)}</p>
                <strong className="block mt-2 text-2xl tabular-nums">
                  <Counter value={String(v)} />
                </strong>
              </div>
            ))}
          </div>
          <Assistance call={call} />
          <Card className="p-5">
            <Catalogue call={call} />
          </Card>
          <Analytics call={call} platform />
          <Card className="p-5">
            <h2 className="font-bold mb-3">{ui("Recent platform activity")}</h2>
            {!summary.activity.length && ui("No records found")}
            {summary.activity.map((a, i) => (
              <div
                key={i}
                className="flex flex-wrap justify-between gap-2 py-3 pl-4 ml-2 border-l-2 border-primary/30 text-sm"
              >
                <span>●　{ui(a.event.replaceAll("_", " "))}</span>
                <time className="text-secondary">
                  {india.stamp(a.createdAt)}
                </time>
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
