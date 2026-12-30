"use client";
import { accountChanged } from "@/pwa/drafts";
import { useCopy, useIndia } from "@/i18n/copy";

import { useEffect, useState } from "react";
import { Button, Card, Skeleton } from "@pharmora/ui";
import { ShieldCheck } from "lucide-react";
import { CurtainLink as Link } from "@/app/transitions";
import { Form } from "./form";
import { api, destination, type Profile } from "./client";
type Session = {
  id: string;
  current: boolean;
  userAgent: string;
  createdAt: string;
};
export function Protected() {
  const ui = useCopy();
  const india = useIndia();

  const [profile, set] = useState<Profile>(),
    [sessions, list] = useState<Session[]>([]),
    [error, fail] = useState(""),
    [busy, working] = useState(false);

  useEffect(() => {
    let active = true;
    let generation = 0;
    async function load() {
      const current = ++generation;
      try {
        const p: Profile = await api("me");
        if (!active || current !== generation) return;
        const result = await api("sessions");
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
  }, []);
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
      <ShieldCheck className="text-plum-500" size={44} />
      <h1 className="font-bold text-3xl">{ui("Account security")}</h1>
      <p className="break-words text-secondary">
        {profile.fullName} · {profile.email}
      </p>
      {profile.platformRole === "SUPER_ADMIN" && (
        <Link className="underline" href={destination(profile)}>
          {ui("Platform overview")}
        </Link>
      )}
      {profile.pharmacies.map((p) => (
        <Button asChild key={p.adminCode}>
          <Link href={"/" + p.adminCode + "/admin"}>
            {p.name} · {p.adminCode}
          </Link>
        </Button>
      ))}
      {profile.onboardingStatus === "PENDING" &&
        profile.platformRole === "USER" && (
          <Link href="/onboarding">{ui("Resume pharmacy setup")}</Link>
        )}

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

      {error && <p role="alert">{ui(error)}</p>}
      <Button variant="ghost" disabled={busy} onClick={() => act("logout")}>
        {ui("Sign out")}
      </Button>
    </div>
  );
}
