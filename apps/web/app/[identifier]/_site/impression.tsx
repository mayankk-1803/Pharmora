"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useIndia } from "@/i18n/copy";
export function Impression({
  ticket,
  slug,
  audienceTicket,
}: {
  ticket: string;
  slug: string;
  audienceTicket?: string;
}) {
  const { hindi } = useIndia(),
    key = "pharmora:stats:" + slug;
  const [choice, set] = useState<string | null>(null),
    [feedback, say] = useState("");
  function choose(value: string) {
    set(value);
    try {
      localStorage.setItem(key, value);
      if (value === "off") {
        localStorage.removeItem(key + ":id");
        sessionStorage.removeItem(key);
      }
    } catch {}
  }
  useEffect(() => {
    function sync() {
      try {
        set(localStorage.getItem(key) ?? "ask");
      } catch {
        set("off");
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  useEffect(() => {
    function send(event: string, fields: object = {}) {
      void fetch("/api/v1/public/pharmacies/activity/view", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Pharmora": "1" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        keepalive: true,
        body: JSON.stringify({ ticket, event, ...fields }),
      }).catch(() => undefined);
    }
    if (
      choice !== "on" ||
      navigator.webdriver ||
      navigator.doNotTrack === "1" ||
      ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)
    )
      return;
    let shown = false;
    function show() {
      if (shown || document.visibilityState !== "visible") return;
      shown = true;
      const tablet =
        /ipad|tablet|android(?!.*mobile)/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      send("view", {
        device: tablet
          ? "tablet"
          : /mobile/i.test(navigator.userAgent)
            ? "mobile"
            : "desktop",
        referral:
          !!document.referrer &&
          new URL(document.referrer).origin !== location.origin,
      });
      try {
        const old = JSON.parse(localStorage.getItem(key + ":id") ?? "null");
        const current =
          old?.until > Date.now()
            ? old
            : { id: crypto.randomUUID(), until: Date.now() + 90 * 86400000 };
        localStorage.setItem(key + ":id", JSON.stringify(current));
        const prior = JSON.parse(sessionStorage.getItem(key) ?? "null");
        const session =
          prior?.until > Date.now() ? prior.id : crypto.randomUUID();
        sessionStorage.setItem(
          key,
          JSON.stringify({ id: session, until: Date.now() + 1800000 }),
        );
        if (audienceTicket)
          send("audience", {
            ticket: audienceTicket,
            visitor: current.id,
            session,
          });
      } catch {}
    }
    function click(e: MouseEvent) {
      const url = (e.target as Element).closest("a")?.href ?? "";
      if (url.startsWith("tel:")) send("call");
      if (url.startsWith("https://wa.me/")) send("whatsapp");
      if (url.startsWith("https://www.google.com/maps/")) send("directions");
    }
    function details() {
      for (const el of document.querySelectorAll(
        '[data-expand^="detail-medicine"]',
      )) {
        if (!el.querySelector("dialog[open]:not([data-closing])")) continue;
        const index = el
          .getAttribute("data-expand")
          ?.match(/^detail-medicine(\d+)-/)?.[1];
        if (index) send("detail", { index: Number(index) });
      }
    }
    const observer = new MutationObserver(details);
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    show();
    details();
    document.addEventListener("visibilitychange", show);
    document.addEventListener("click", click, true);
    function shared() {
      send("share");
    }
    window.addEventListener("site-shared", shared);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", show);
      document.removeEventListener("click", click, true);
      window.removeEventListener("site-shared", shared);
    };
  }, [ticket, key, choice, audienceTicket]);
  return (
    <aside className="flex flex-wrap items-center justify-center gap-3 text-sm p-2 bg-card text-foreground">
      <button
        className="underline"
        onClick={async () => {
          const url = location.origin + "/" + slug;
          try {
            if (navigator.share) await navigator.share({ url });
            else {
              await navigator.clipboard.writeText(url);
              say(hindi ? "लिंक कॉपी हुआ" : "Link copied");
              return;
            }
            window.dispatchEvent(new Event("site-shared"));
          } catch (e) {
            if ((e as Error).name !== "AbortError") say(url);
          }
        }}
      >
        {hindi ? "वेबसाइट साझा करें" : "Share website"}
      </button>
      <output>{feedback}</output>
      <a
        className="underline"
        target="_blank"
        rel="noopener noreferrer"
        href="/privacy"
      >
        {hindi ? "गोपनीयता सूचना" : "Privacy notice"}
      </a>
      {choice === "ask" ? (
        <>
          <span>
            {hindi
              ? "विज़िट, दवा गतिविधि और संपर्क क्लिक के आँकड़ों के लिए 90 दिन की ब्राउज़र आईडी की अनुमति दें? खोज के शब्द सहेजे नहीं जाते।"
              : "Allow a 90-day browser ID for visit estimates and aggregate medicine activity and contact clicks? Search text is never saved in analytics."}
          </span>
          <button className="font-bold underline" onClick={() => choose("on")}>
            {hindi ? "अनुमति दें" : "Allow"}
          </button>
          <button className="underline" onClick={() => choose("off")}>
            {hindi ? "नहीं" : "Decline"}
          </button>
        </>
      ) : (
        choice && (
          <button onClick={() => choose(choice === "on" ? "off" : "ask")}>
            {choice === "on"
              ? hindi
                ? "आँकड़े बंद करें"
                : "Disable analytics"
              : hindi
                ? "गोपनीयता"
                : "Privacy"}
          </button>
        )
      )}
    </aside>
  );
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
