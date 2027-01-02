"use client";
import { themeWipe, useSwipe } from "@/app/transitions";
import "./workspace.css";
import { Avatar } from "./uploads";
import { Inbox } from "./notifications/inbox";
import { useCopy } from "@/i18n/copy";

import {
  useContext,
  useEffect,
  createContext,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CurtainLink as Link } from "@/app/transitions";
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
  ExternalLink,
} from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import { Button, Tooltip, useTheme } from "@pharmora/ui";
import type { Dashboard } from "@pharmora/types";
import { Private } from "../../private";
import { api, type Profile } from "../../(auth)/client";
import { websiteState } from "./sections";
import { navigation } from "./sections";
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

  const [compact, toggle] = useState(data.preferences?.collapsed ?? false),
    [error, fail] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = matchMedia("(min-width:64rem)");
    const close = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  const swipe = useSwipe({ left: () => dialog.current?.close() });
  const { resolvedTheme, setTheme } = useTheme();
  const base = "/" + data.pharmacy.adminCode + "/admin",
    path = usePathname(),
    query = useSearchParams(),
    section = path.slice(base.length + 1),
    active = navigation.find(
      (s) =>
        s.path ===
        (section === "inventory" && query.get("kind") === "medicines"
          ? "inventory?kind=medicines"
          : section),
    );
  useEffect(() => {
    for (const item of document.querySelectorAll<HTMLElement>(
      "[data-sidebar] [aria-current]",
    )) {
      const rail = item.closest<HTMLElement>("[data-sidebar]");
      if (!rail || !rail.clientHeight) continue;
      const r = rail.getBoundingClientRect(),
        b = item.getBoundingClientRect();
      if (b.top < r.top || b.bottom > r.bottom)
        rail.scrollTop += b.top - r.top - r.height / 2;
    }
  }, [active, compact]);
  const reduced = useReducedMotion() || data.preferences?.reduce;
  const owner = data.role === "PHARMACY_OWNER";
  const allowed = (part: string) =>
    owner || !part || !!data.permissions?.includes(part);
  useEffect(() => {
    toggle(data.preferences?.collapsed ?? false);
  }, [data.preferences?.collapsed]);
  const themePreference = data.preferences?.theme,
    localePreference = data.preferences?.locale;
  useEffect(() => {
    if (!themePreference || !localePreference) return;
    setTheme(themePreference);
    if (document.documentElement.lang !== localePreference) {
      document.cookie =
        "pharmora-language=" +
        localePreference +
        "; Path=/; Max-Age=31536000; SameSite=Lax" +
        (location.protocol === "https:" ? "; Secure" : "");
      if (document.cookie.includes("pharmora-language=" + localePreference))
        location.reload();
    }
  }, [themePreference, localePreference, setTheme]);
  useEffect(() => {
    let onEntry;
    try {
      onEntry = sessionStorage.getItem("pharmora:workspace-entry");
      sessionStorage.removeItem("pharmora:workspace-entry");
    } catch {
      return;
    }
    if (
      path === base &&
      !location.hash &&
      data.preferences?.landing &&
      onEntry &&
      Date.now() - Number(onEntry) < 15000
    )
      location.replace(base + "/" + data.preferences.landing);
  }, [base, path, data.preferences?.landing]);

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
      <div className="flex flex-col h-full overflow-hidden p-3 gap-3">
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
            <Avatar
              name={data.pharmacy.name}
              path={data.logo ? "profile/self/media/" + data.logo : undefined}
            />
            <div className="truncate">
              <strong>{data.pharmacy.name}</strong>
              <p className="font-mono text-xs text-secondary">
                #{data.pharmacy.adminCode}
              </p>
            </div>
          </div>
        )}
        <nav
          data-sidebar=""
          aria-label={ui("Workspace")}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden motion-safe:scroll-smooth"
        >
          {navigation
            .filter((s) => allowed(s.path.split("?")[0]))
            .map((s) => {
              const label = ui(s.label);
              const link = (
                <Link
                  aria-label={label}
                  aria-current={active === s ? "page" : undefined}
                  className="relative flex items-center gap-2.5 rounded-xl px-3 min-h-10 text-secondary font-medium hover:bg-muted aria-[current]:bg-primary aria-[current]:text-white"
                  href={base + (s.path ? "/" + s.path : "")}
                >
                  {active === s && (
                    <motion.span
                      layoutId={mobile ? "drawer-current" : "rail-current"}
                      className="absolute left-0 h-5 w-1 rounded-full bg-plum-300"
                    />
                  )}
                  <s.icon className="shrink-0" size={18} />
                  {!small && label}
                </Link>
              );
              return (
                <div key={s.path}>
                  {s.group && !small && (
                    <p className="px-3 mt-3 mb-1 text-[11px] font-bold uppercase tracking-wider text-secondary">
                      {ui(s.group)}
                    </p>
                  )}
                  {small ? <Tooltip label={label}>{link}</Tooltip> : link}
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
    <MotionConfig reducedMotion={reduced ? "always" : "user"}>
      <Workspace.Provider value={{ data, profile, base }}>
        <div
          data-workspace={profile.id + "-" + data.pharmacy.adminCode}
          data-density={data.preferences?.density}
          data-reduce={!!reduced}
          className="workspace flex min-h-dvh bg-background text-sm wrap-anywhere"
        >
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
            data-drawer="left"
            {...swipe}
            aria-label={ui("Pharmacy navigation")}
            onClick={(e) => {
              if (
                e.target === e.currentTarget ||
                (e.target instanceof Element && e.target.closest("a"))
              )
                dialog.current?.close();
            }}
            className="m-0 h-dvh max-h-none w-72 bg-card text-foreground backdrop:bg-plum-950/40"
          >
            {nav(true)}
          </dialog>
          <div className="min-w-0 flex-1">
            <header className="workspace-header bg-card border-b px-3 sm:px-7 py-3 flex items-center gap-1 sm:gap-4">
              <Button
                className="lg:hidden"
                variant="ghost"
                aria-label={ui("Open navigation")}
                onClick={() => {
                  dialog.current?.showModal();
                  dialog.current
                    ?.querySelector("[aria-current]")
                    ?.scrollIntoView({ block: "nearest" });
                }}
              >
                <Menu size={20} />
              </Button>
              <div className="min-w-0 mr-auto">
                <strong className="block truncate">
                  {path === base ? ui("Dashboard") : data.pharmacy.name}
                </strong>
                <nav
                  aria-label={ui("Breadcrumb")}
                  className="text-xs text-secondary truncate"
                >
                  <Link href={base}>{ui("Home")}</Link> / {ui(active?.label)}
                </nav>
              </div>
              {owner && <Inbox compact />}{" "}
              {owner && path !== base && (
                <span className="hidden sm:inline bg-muted rounded-full px-2 py-1 text-xs font-semibold capitalize">
                  {ui(websiteState(data.website?.status))}
                </span>
              )}
              {owner && path !== base && (
                <div className="hidden md:block">
                  <ViewSite />
                </div>
              )}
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
                  <span className="grid place-items-center size-11 rounded-full bg-plum-900 text-white font-bold">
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
            <main
              data-workspace-page=""
              key={path}
              className="max-w-[1480px] mx-auto p-4 sm:p-7 xl:p-9"
            >
              {allowed(path.slice(base.length + 1).split("/")[0]) ? (
                children
              ) : (
                <p role="alert">{ui("Access denied.")}</p>
              )}
            </main>
            {owner && (
              <nav
                aria-label={ui("Workspace")}
                className="sticky bottom-0 z-10 lg:hidden grid grid-cols-4 bg-card border-t pb-[env(safe-area-inset-bottom)] text-xs text-center font-semibold"
              >
                {[
                  ["", "Home"],
                  ["/inventory", "My Medicines"],
                  ["/publishing", "My Website"],
                ].map(([url, label]) => (
                  <Link
                    key={url}
                    href={base + url}
                    aria-current={path === base + url ? "page" : undefined}
                    className="grid place-items-center min-h-14 p-1 aria-[current]:bg-primary aria-[current]:text-white"
                  >
                    {label}
                  </Link>
                ))}
                <button
                  onClick={() => {
                    const el = dialog.current;
                    el?.showModal();
                    el?.querySelector("[aria-current]")?.scrollIntoView({
                      block: "nearest",
                    });
                  }}
                >
                  {ui("Menu")}
                </button>
              </nav>
            )}
          </div>
        </div>
      </Workspace.Provider>
    </MotionConfig>
  );
}
