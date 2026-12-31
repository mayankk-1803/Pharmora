"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useIndia } from "@/i18n/copy";
import { api } from "./(auth)/client";
import { endSession, expired, remaining, session } from "./(auth)/session";

export function SessionMonitor() {
  const path = usePathname(),
    { hindi } = useIndia();
  const [seconds, count] = useState<number | null>(null),
    [busy, lock] = useState(false),
    [error, fail] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const active =
    /^\/(?:[1-9]\d{5}\/(?:admin|super-admin)|account|onboarding)(?:\/|$)/.test(
      path,
    );
  useEffect(() => {
    if (!active) return;
    let alive = true,
      timer = 0,
      trail = 0,
      lastSent = 0,
      lastEvent = 0,
      checking = false,
      checkAgain = false,
      writing = false,
      channel: BroadcastChannel | undefined,
      key = "",
      lastCheck = 0;
    const hide = () => {
      document.documentElement.dataset.sessionChecking = "";
    };
    const reveal = () => {
      delete document.documentElement.dataset.sessionChecking;
    };
    async function verify() {
      if (!session.clock || session.ending) return;
      if (checking) {
        checkAgain = true;
        return;
      }
      checking = true;
      lastCheck = Date.now();
      try {
        await api("idle");
      } catch {
        if (alive && remaining() <= 0) endSession(expired(), false);
      } finally {
        checking = false;
        if (alive && checkAgain) {
          checkAgain = false;
          void verify();
        }
        if (alive && !session.ending && remaining() > 0) reveal();
      }
    }
    function receive(action: string) {
      if (action === "logout") {
        endSession(expired() === "idle" ? "idle" : "", false);
        return;
      }
      if (
        action === "updated" &&
        (remaining() <= (session.clock?.warningMs ?? 0) ||
          Date.now() - lastCheck > 400)
      )
        void verify();
    }
    function storage(e: StorageEvent) {
      if (!channel && e.key === key && e.newValue)
        receive(e.newValue.split(":")[0]);
    }
    function tick() {
      clearTimeout(timer);
      const clock = session.clock;
      if (!alive || !clock || session.ending) return;
      if (!key) {
        key = "pharmora-idle-" + clock.scope;
        try {
          channel = new BroadcastChannel(key);
          channel.onmessage = (e) => receive(e.data);
        } catch {}
      }
      const left = remaining();
      if (left <= 0) {
        hide();
        void verify();
        return;
      }
      reveal();
      const warn = left <= clock.warningMs;
      if (!warn) fail(false);
      count(warn ? Math.ceil(left / 1000) : null);
      timer = window.setTimeout(
        tick,
        warn ? Math.min(left, 1000) : left - clock.warningMs,
      );
    }
    function resume() {
      if (!document.hidden) {
        tick();
        if (remaining() > 0 && Date.now() - lastCheck > 1000) void verify();
      }
    }
    function suspend(e: PageTransitionEvent) {
      if (e.persisted && session.clock) hide();
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted && session.clock) void verify();
    }
    async function send() {
      if (
        Date.now() - lastEvent > 17000 ||
        !alive ||
        !session.clock ||
        session.ending ||
        remaining() <= session.clock.warningMs ||
        writing
      )
        return;
      lastSent = Date.now();
      writing = true;
      try {
        await api("activity", "POST");
      } catch {
        /* A failed request never moves the deadline. */
      } finally {
        writing = false;
      }
    }
    function interact(e: Event) {
      if (
        !e.isTrusted ||
        document.hidden ||
        !session.clock ||
        remaining() <= session.clock.warningMs ||
        dialog.current?.open
      )
        return;
      if (e instanceof KeyboardEvent && e.repeat) return;
      if (e.type === "click" && Date.now() - lastEvent < 500) return;
      lastEvent = Date.now();
      clearTimeout(trail);
      if (Date.now() - lastSent >= 15000 && !writing) void send();
      else
        trail = window.setTimeout(
          send,
          Math.max(500, 15000 - (Date.now() - lastSent)),
        );
    }
    const options = { capture: true, passive: true };
    const events = [
      "pointerdown",
      "keydown",
      "wheel",
      "touchstart",
      "touchmove",
      "input",
      "click",
    ];
    events.forEach((name) => window.addEventListener(name, interact, options));
    window.addEventListener("pharmora-clock", tick);
    window.addEventListener("storage", storage);
    window.addEventListener("pagehide", suspend);
    window.addEventListener("pageshow", restore);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
      clearTimeout(trail);
      channel?.close();
      reveal();
      events.forEach((name) =>
        window.removeEventListener(name, interact, true),
      );
      window.removeEventListener("pharmora-clock", tick);
      window.removeEventListener("storage", storage);
      window.removeEventListener("pagehide", suspend);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [active]);
  const warning = active && seconds !== null;
  useEffect(() => {
    const el = dialog.current;
    if (!el || !warning) return;
    el.showModal();
    return () => el.close();
  }, [warning]);
  async function respond(stay: boolean) {
    if (busy) return;
    lock(true);
    fail(false);
    try {
      await api(stay ? "activity" : "logout", "POST");
      if (!stay) endSession("", false);
    } catch {
      fail(true);
    } finally {
      lock(false);
    }
  }
  if (path === "/login") return <SessionNotice hindi={hindi} />;
  if (!active) return null;
  const time = seconds ?? 0;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="idle-title"
      aria-describedby="idle-description"
      onCancel={(e) => e.preventDefault()}
      className="m-auto max-w-[min(92vw,28rem)] bg-card text-foreground p-6 rounded-2xl border backdrop:bg-black/50"
    >
      <h2 id="idle-title" className="text-xl font-bold">
        {hindi
          ? "आपका सत्र समाप्त होने वाला है"
          : "Your session is about to expire"}
      </h2>
      <p id="idle-description" className="mt-3">
        {hindi
          ? "सुरक्षा के लिए निष्क्रियता के कारण आप 2 मिनट में स्वतः साइन आउट हो जाएँगे।"
          : "For your security, you will be automatically logged out in 2 minutes due to inactivity."}
      </p>
      <p role="timer" className="my-4 text-3xl font-bold tabular-nums">
        {String(Math.floor(time / 60)).padStart(2, "0")}:
        {String(time % 60).padStart(2, "0")}
      </p>
      <p className="text-sm mb-4">
        {hindi ? "बिना सहेजे बदलाव खो सकते हैं।" : "Unsaved changes may be lost."}
      </p>
      {error && (
        <p role="alert">
          {hindi
            ? "कनेक्शन जाँचें और फिर कोशिश करें।"
            : "Check your connection and try again."}
        </p>
      )}
      <div className="flex gap-3 flex-wrap">
        <button
          disabled={busy}
          className="min-h-11 rounded-xl bg-primary text-white px-4"
          onClick={() => respond(true)}
        >
          {hindi ? "साइन इन रहें" : "Stay Signed In"}
        </button>
        <button
          disabled={busy}
          className="min-h-11 px-3"
          onClick={() => respond(false)}
        >
          {hindi ? "अभी लॉग आउट करें" : "Log Out Now"}
        </button>
      </div>
    </dialog>
  );
}
function SessionNotice({ hindi }: { hindi: boolean }) {
  const reason = useSearchParams().get("session");
  if (!reason) return null;
  return (
    <p role="status" className="bg-muted p-3 text-center">
      {reason === "idle"
        ? hindi
          ? "30 मिनट की निष्क्रियता के कारण आपका सत्र समाप्त हो गया। दोबारा साइन इन करें।"
          : "Your session expired due to 30 minutes of inactivity. Please sign in again."
        : hindi
          ? "सत्र समाप्त हुआ। दोबारा साइन इन करें।"
          : "Your session ended. Please sign in again."}
    </p>
  );
}
