"use client";
import { Inbox } from "./notifications/inbox";
import { useCopy } from "@/i18n/copy";

import {
  useContext,
  createContext,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Menu,
  X,
  PanelLeft,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Moon,
  Sun,
  Store,
  ExternalLink,
} from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import { Button, Tooltip, useTheme } from "@pharmora/ui";
import type { Dashboard } from "@pharmora/types";
import { Private } from "../../private";
import { api, type Profile } from "../../(auth)/client";
import { sections } from "./sections";
export const Workspace = createContext<{
  data: Dashboard;
  profile: Profile;
  base: string;
} | null>(null);
export function ViewSite() {
  const ui = useCopy();

  const ctx = useContext(Workspace);
  if (!ctx?.data.website) return null;
  return (
    <Link
      href={ctx.base + "/website-preview"}
      className="inline-flex items-center gap-2 text-secondary rounded-xl border px-3 min-h-11"
    >
      <ExternalLink size={16} />
      {ui("Preview website")}
    </Link>
  );
}
export default function Admin({
  code,
  children,
}: {
  code: string;
  children: ReactNode;
}) {
  return (
    <Private<Dashboard> dashboard path={"pharmacies/" + code + "/dashboard"}>
      {(data, profile) => (
        <Frame data={data} profile={profile}>
          {children}
        </Frame>
      )}
    </Private>
  );
}
function Frame({
  data,
  profile,
  children,
}: {
  data: Dashboard;
  profile: Profile;
  children: ReactNode;
}) {
  const ui = useCopy();

  const [compact, toggle] = useState(false),
    [error, fail] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { resolvedTheme, setTheme } = useTheme();
  const base = "/" + data.pharmacy.adminCode + "/admin",
    path = usePathname(),
    active = sections.find((s) => path === base + (s.path ? "/" + s.path : ""));
  const reduced = useReducedMotion();
  async function logout() {
    try {
      await api("logout", "POST", undefined, true, profile.id);
      location.replace("/login");
    } catch {
      dialog.current?.close();
      fail(true);
    }
  }
  const account = (
    <>
      <Link
        className="flex items-center gap-3 p-3 hover:bg-muted rounded-xl"
        href="/account/security"
      >
        <ShieldCheck size={18} />
        {ui("Account security")}
      </Link>
      <button
        className="flex items-center gap-3 p-3 hover:bg-muted rounded-xl w-full"
        onClick={logout}
      >
        <LogOut size={18} />
        {ui("Sign out")}
      </button>
    </>
  );
  function nav(mobile: boolean) {
    const small = !mobile && compact;
    return (
      <div className="flex flex-col h-full overflow-y-auto p-3 gap-3">
        <div className="flex items-center gap-2 px-1">
          {!small && (
            <>
              <Plus
                strokeWidth={4}
                className="size-8 bg-primary text-white p-1 rounded-xl"
              />
              <strong className="text-xl tracking-tight mr-auto">
                Pharmora
              </strong>
            </>
          )}
          <Button
            variant="ghost"
            aria-label={
              mobile
                ? ui("Close navigation")
                : small
                  ? ui("Expand sidebar")
                  : ui("Collapse sidebar")
            }
            onClick={() =>
              mobile ? dialog.current?.close() : toggle(!compact)
            }
          >
            {mobile ? <X size={19} /> : <PanelLeft size={19} />}
          </Button>
        </div>
        {!small && (
          <div className="rounded-xl bg-muted p-3 flex items-center gap-3">
            <Store className="shrink-0" size={20} />
            <div className="truncate">
              <strong>{data.pharmacy.name}</strong>
              <p className="font-mono text-xs text-secondary">
                #{data.pharmacy.adminCode}
              </p>
            </div>
          </div>
        )}
        <nav aria-label={ui("Workspace")} className="flex-1">
          {sections.map((s) => {
            const soon =
              s.path &&
              ![
                "profile",
                "licences",
                "pharmacists",
                "inventory",
                "compliance",
                "appearance",
                "publishing",
                "qr",
                "imports",
                "analytics",
                "notifications",
                "activity",
              ].includes(s.path);
            const label = ui(s.label) + (soon ? ui(" · Coming soon") : "");
            const link = (
              <Link
                aria-label={ui(label)}
                aria-current={active === s ? "page" : undefined}
                onClick={() => dialog.current?.close()}
                className="flex items-center gap-2.5 rounded-xl px-3 min-h-11 text-secondary font-medium hover:bg-muted aria-[current]:bg-primary aria-[current]:text-white"
                href={base + (s.path ? "/" + s.path : "")}
              >
                <s.icon size={18} />
                {!small && (
                  <>
                    {ui(s.label)}
                    {soon && (
                      <span className="ml-auto text-xs">{ui("Soon")}</span>
                    )}
                  </>
                )}
              </Link>
            );
            return (
              <div key={s.path}>
                {s.group && !small && (
                  <p className="px-3 mt-4 mb-1 text-[11px] font-bold uppercase tracking-wider text-secondary">
                    {ui(s.group)}
                  </p>
                )}
                {small ? <Tooltip label={ui(label)}>{link}</Tooltip> : link}
              </div>
            );
          })}
        </nav>
        <div className="border-t pt-2">
          {small ? (
            <>
              <Tooltip label={ui("Account security")}>
                <Button asChild variant="ghost">
                  <Link
                    aria-label={ui("Account security")}
                    href="/account/security"
                  >
                    <ShieldCheck size={18} />
                  </Link>
                </Button>
              </Tooltip>
              <Tooltip label={ui("Sign out")}>
                <Button
                  variant="ghost"
                  aria-label={ui("Sign out")}
                  onClick={logout}
                >
                  <LogOut size={18} />
                </Button>
              </Tooltip>
            </>
          ) : (
            account
          )}
        </div>
      </div>
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      <Workspace.Provider value={{ data, profile, base }}>
        <div className="workspace flex min-h-dvh bg-background text-sm wrap-anywhere">
          <motion.aside
            initial={false}
            animate={{ width: compact ? 76 : 272 }}
            transition={{ duration: reduced ? 0 : 0.18 }}
            className="hidden lg:block sticky top-0 h-dvh shrink-0 bg-card border-r"
          >
            {nav(false)}
          </motion.aside>
          <dialog
            ref={dialog}
            aria-label={ui("Pharmacy navigation")}
            onClick={(e) => {
              if (e.target === e.currentTarget) dialog.current?.close();
            }}
            className="m-0 h-dvh max-h-none w-72 bg-card text-foreground backdrop:bg-slate-950/40"
          >
            {nav(true)}
          </dialog>
          <div className="min-w-0 flex-1">
            <header className="workspace-header bg-card border-b px-3 sm:px-7 py-3 flex items-center gap-1 sm:gap-4">
              <Button
                className="lg:hidden"
                variant="ghost"
                aria-label={ui("Open navigation")}
                onClick={() => dialog.current?.showModal()}
              >
                <Menu size={20} />
              </Button>
              <div className="min-w-0 mr-auto">
                <strong className="block truncate">{data.pharmacy.name}</strong>
                <nav
                  aria-label={ui("Breadcrumb")}
                  className="text-xs text-secondary truncate"
                >
                  <Link href={base}>{ui("Home")}</Link> / {ui(active?.label)}
                </nav>
              </div>
              <Inbox compact />{" "}
              <span className="hidden sm:inline bg-muted rounded-full px-2 py-1 text-xs font-semibold capitalize">
                {ui(data.website?.status.toLowerCase() ?? "No site")}
              </span>
              <div className="hidden md:block">
                <ViewSite />
              </div>
              <Button
                variant="ghost"
                aria-label={ui("Toggle theme")}
                onClick={() =>
                  setTheme(resolvedTheme === "dark" ? "light" : "dark")
                }
              >
                <Moon size={18} className="dark:hidden" />
                <Sun size={18} className="hidden dark:block" />
              </Button>
              <details
                className="relative"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.currentTarget.open = false;
                    e.currentTarget.querySelector("summary")?.focus();
                  }
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget))
                    e.currentTarget.open = false;
                }}
              >
                <summary
                  aria-label={ui("Account menu")}
                  className="flex cursor-pointer items-center gap-2"
                >
                  <span className="grid place-items-center size-11 rounded-full bg-blue-900 text-white font-bold">
                    {profile.fullName
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")}
                  </span>
                  <ChevronDown className="hidden sm:block" size={16} />
                </summary>
                <div className="absolute z-10 right-0 top-full mt-2 w-60 bg-card shadow-xl border rounded-2xl p-2">
                  <strong className="block p-3">{profile.fullName}</strong>
                  {profile.pharmacies.length > 1 && (
                    <Link
                      className="block p-3 underline"
                      href="/account/security"
                    >
                      {ui("Switch pharmacy")}
                    </Link>
                  )}
                  {account}
                </div>
              </details>
            </header>
            {error && (
              <p role="alert" className="p-4">
                {ui("Could not sign out. Try again.")}
              </p>
            )}
            <main className="max-w-[1480px] mx-auto p-4 sm:p-7 xl:p-9">
              {children}
            </main>
          </div>
        </div>
      </Workspace.Provider>
    </MotionConfig>
  );
}
