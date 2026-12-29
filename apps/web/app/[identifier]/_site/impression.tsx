"use client";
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
