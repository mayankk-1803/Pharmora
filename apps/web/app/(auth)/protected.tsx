"use client";
import { accountChanged } from "@/pwa/drafts";
import { useCopy, useIndia } from "@/i18n/copy";

import { useEffect, useState } from "react";
import { Button, Card, Skeleton } from "@pharmora/ui";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Form } from "./form";
import { api, destination, type Profile } from "./client";
type Session = {
  id: string;
  current: boolean;
  userAgent: string;
  createdAt: string;
};
export function Protected({ area }: { area: "super-admin" | "security" }) {
  const ui = useCopy();
  const india = useIndia();

  const [profile, set] = useState<Profile>(),
    [sessions, list] = useState<Session[]>([]),
    [error, fail] = useState(""),
    [busy, working] = useState(false);
  const security = area === "security";
  useEffect(() => {
    let active = true;
    let generation = 0;
    async function load() {
      const current = ++generation;
      try {
        const p: Profile = await api("me");
        if (!active || current !== generation) return;
        if (!security && destination(p) !== "/" + area) {
          location.replace(destination(p));
          return;
        }
        if (area === "super-admin") await api("super-admin");
        const result = security ? await api("sessions") : [];
        if (active && current === generation) {
          fail("");
          list(result);
          set(p);
        }
      } catch {
        if (active && current === generation) {
          set(undefined);
          list([]);
          fail("Unable to access this page. Please sign in again.");
        }
      }
    }
    void load();
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    function recheck() {
      if (document.visibilityState === "visible") {
        set(undefined);
        list([]);
        void load();
      }
    }
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("pageshow", restore);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("pageshow", restore);
    };
  }, [area, security]);
  async function act(path: string, session?: Session) {
    working(true);
    try {
      await api(path, session ? "DELETE" : "POST");
      if (!session || session.current) {
        await accountChanged();
        location.replace("/login");
      } else list(await api("sessions"));
    } catch {
      fail("Could not complete that action. Please try again.");
    } finally {
      working(false);
    }
  }
  if (!profile)
    return error ? (
      <p role="alert">
        {ui(error)} <Link href="/login">{ui("Sign in")}</Link>
      </p>
    ) : (
      <Skeleton className="h-40" />
    );
  return (
    <div className="space-y-6">
      <ShieldCheck className="text-blue-500" size={44} />
      <h1 className="font-bold text-3xl">
        {security ? ui("Account security") : ui("Super-admin access confirmed")}
      </h1>
      <p className="break-words text-secondary">
        {profile.fullName} · {profile.email}
      </p>
      {security &&
        profile.pharmacies.map((p) => (
          <Button asChild key={p.adminCode}>
            <Link href={"/" + p.adminCode + "/admin"}>
              {p.name} · {p.adminCode}
            </Link>
          </Button>
        ))}
      {security &&
        profile.onboardingStatus === "PENDING" &&
        profile.platformRole === "USER" && (
          <Link href="/onboarding">{ui("Resume pharmacy setup")}</Link>
        )}
      {security ? (
        <>
          <Card className="p-5 space-y-4">
            <h2 className="text-xl font-bold">{ui("Active sessions")}</h2>
            {sessions.map((s) => (
              <div key={s.id} className="border-t pt-4 text-sm break-words">
                <strong>
                  {s.current ? ui("This device") : ui("Other session")}
                </strong>
                <p className="text-secondary">
                  {s.userAgent} · {india.date(s.createdAt)}
                </p>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => act("sessions/" + s.id, s)}
                >
                  {ui("Revoke session")}
                </Button>
              </div>
            ))}
            <Button disabled={busy} onClick={() => act("logout-all")}>
              {ui("Sign out everywhere")}
            </Button>
          </Card>
          <Form mode="change-password" />
        </>
      ) : (
        <Button asChild>
          <Link href="/account/security">{ui("Account security")}</Link>
        </Button>
      )}
      {error && <p role="alert">{ui(error)}</p>}
      <Button variant="ghost" disabled={busy} onClick={() => act("logout")}>
        {ui("Sign out")}
      </Button>
    </div>
  );
}
