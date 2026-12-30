"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export function Impression({ ticket }: { ticket: string }) {
  useEffect(() => {
    let sent = false;
    function show() {
      if (sent || document.visibilityState !== "visible") return;
      sent = true;
      void fetch("/api/v1/public/pharmacies/activity/view", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Pharmora": "1" },
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "origin",
        body: JSON.stringify({ ticket }),
        keepalive: true,
      }).catch(() => undefined);
    }
    document.addEventListener("visibilitychange", show);
    show();
    return () => document.removeEventListener("visibilitychange", show);
  }, [ticket]);
  return null;
}

// Refresh the router's in-memory payload on owner edits and browser cache restoration.
export function MediaRefresh({ slug }: { slug: string }) {
  const router = useRouter();
  useEffect(() => {
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    window.addEventListener("pageshow", restored);
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel("pharmora:public-media:" + slug);
      channel.onmessage = () => router.refresh();
    } catch {
      /* Fresh navigations also fetch with no-store. */
    }
    return () => {
      window.removeEventListener("pageshow", restored);
      channel?.close();
    };
  }, [router, slug]);
  return null;
}
