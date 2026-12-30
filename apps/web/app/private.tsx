"use client";
import { themeWipe } from "@/app/transitions";
import { useCopy } from "@/i18n/copy";

import { useEffect, useState, type ReactNode } from "react";
import { CurtainLink as Link } from "@/app/transitions";
import { Plus, Moon, Sun, ShieldCheck } from "lucide-react";
import { Button, useTheme, Skeleton } from "@pharmora/ui";
import { api, destination, type Profile } from "./(auth)/client";
export function Shell({ children }: { children: ReactNode }) {
  const ui = useCopy();

  const { resolvedTheme, setTheme } = useTheme();
  return (
    <div className="min-h-dvh pb-12">
      <header className="bg-card border-b">
        <div className="flex items-center mx-auto max-w-6xl px-4 sm:px-8 h-18 gap-3">
          <Plus
            strokeWidth={4}
            className="size-9 rounded-xl bg-primary text-white p-1"
          />
          <strong className="text-xl tracking-tight mr-auto">Pharmora</strong>
          <Link
            className="flex items-center gap-2 text-secondary text-sm"
            aria-label={ui("Account security")}
            href="/account/security"
          >
            <ShieldCheck size={19} />
            <span className="hidden sm:inline">{ui("Account security")}</span>
          </Link>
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
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 sm:px-8 mt-7 sm:mt-12 wrap-anywhere">
        {children}
      </main>
    </div>
  );
}
export function Private<T>({
  path,
  children,
  setup = false,
  dashboard = false,
}: {
  path: string;
  children: (data: T, p: Profile) => ReactNode;
  setup?: boolean;
  dashboard?: boolean;
}) {
  const ui = useCopy();

  const [hidden, conceal] = useState(false);
  const [state, set] = useState<{ profile: Profile; data: T }>(),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true,
      sequence = 0;
    async function load() {
      const n = ++sequence;
      try {
        const p: Profile = await api("me");
        if (!live || n !== sequence) return;
        if (
          dashboard &&
          !p.pharmacies.length &&
          p.onboardingStatus === "PENDING"
        ) {
          location.replace(destination(p));
          return;
        }
        if (
          setup &&
          (p.platformRole !== "USER" || p.onboardingStatus !== "PENDING")
        ) {
          location.replace(destination(p));
          return;
        }
        const data = await api(path, "GET", undefined, true, p.id);
        if (live && n === sequence) {
          conceal(false);
          fail("");
          set((prev) =>
            setup && prev?.profile.id === p.id ? prev : { profile: p, data },
          );
        }
      } catch {
        if (live && n === sequence) {
          set(undefined);
          fail("Unable to access this page. Check your account or try again.");
        }
      }
    }
    void load();
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    function check() {
      if (dashboard) {
        sequence++;
        conceal(true);
      }
      if (document.visibilityState === "visible") void load();
    }
    if (dashboard) window.addEventListener("workspace-update", load);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("workspace-update", load);
      live = false;
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", restore);
    };
  }, [path, setup, dashboard]);
  if (dashboard && state)
    return (
      <div hidden={hidden} key={state.profile.id}>
        {children(state.data, state.profile)}
      </div>
    );
  if (dashboard && !error)
    return (
      <main role="status" className="p-6 grid gap-6 lg:ml-64">
        <span className="sr-only">{ui("Loading dashboard")}</span>
        <Skeleton className="h-20" />
        <Skeleton className="h-36" />
        <Skeleton className="h-96" />
      </main>
    );
  return (
    <Shell>
      {state ? (
        <div key={state.profile.id}>{children(state.data, state.profile)}</div>
      ) : error ? (
        <div role="alert">
          {ui(error)}{" "}
          {dashboard && (
            <Button className="m-3" onClick={() => location.reload()}>
              {ui("Retry")}
            </Button>
          )}
          <Link className="underline" href="/account/security">
            {ui("Account security")}
          </Link>
        </div>
      ) : (
        <Skeleton className="h-64" />
      )}
    </Shell>
  );
}
