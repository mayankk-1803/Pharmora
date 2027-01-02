"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useNow } from "next-intl";
import { Counter } from "@/app/motion";
import { useIndia, useCopy } from "@/i18n/copy";
import { useResource, useOwner, control } from "../controls";
import { pages } from "../../_site/routes";
const Chart = dynamic(() => import("../../_reports/charts"), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse bg-muted" />,
});
type Values = Record<string, number>;
type Rank = { _id: string; value: number }[];
type Report = {
  totals: Values;
  previous: Values | null;
  daily: { name: string; views: number; visitors?: number }[];
  pages: Values;
  devices: Values;
  sources: Values;
  matched: Rank;
  detail: Rank;
};
const metrics = [
  ["sessions", "Visits (est.)", "विज़िट (अनुमान)"],
  ["unique", "Unique visitors (est.)", "अलग विज़िटर (अनुमान)"],
  ["visit", "Page views", "पेज व्यू"],
  ["search", "Medicine searches", "दवा की खोज"],
  ["detail", "Medicine detail views", "दवा विवरण व्यू"],
  ["call", "Call clicks", "कॉल क्लिक"],
  ["whatsapp", "WhatsApp clicks", "WhatsApp क्लिक"],
  ["directions", "Direction clicks", "रास्ता क्लिक"],
  ["qr", "QR visits", "QR विज़िट"],
  ["share", "Website shares", "वेबसाइट शेयर"],
];
const day = 86400000;
export function Performance() {
  const { hindi } = useIndia(),
    t = (a: string, b: string) => (hindi ? b : a);
  const now = useNow().getTime(),
    date = (n: number) =>
      new Date(now + 19800000 - (n - 1) * day).toISOString().slice(0, 10);
  const [period, pick] = useState(7),
    [start, begin] = useState(date(7)),
    [end, finish] = useState(date(1));
  const from = period ? date(period) : start,
    to = period ? date(1) : end;
  return (
    <section className="grid gap-4 min-w-0">
      <div className="cluster">
        <h2 className="mr-auto">{t("Website performance", "वेबसाइट प्रदर्शन")}</h2>
        {[1, 7, 30, 90, 0].map((n) => (
          <button
            key={n}
            className="text-sm py-2 border-b-2 border-transparent hover:border-primary aria-pressed:border-primary"
            aria-pressed={period === n}
            onClick={() => pick(n)}
          >
            {n === 1
              ? t("Today", "आज")
              : n
                ? t("Last " + n + " days", "पिछले " + n + " दिन")
                : t("Custom", "अपनी तारीखें")}
          </button>
        ))}
      </div>
      {!period && (
        <div className="cluster">
          <label>
            {t("From", "से")}
            <input
              className={control}
              type="date"
              max={date(1)}
              value={start}
              onChange={(e) => begin(e.target.value)}
            />
          </label>
          <label>
            {t("Through", "तक")}
            <input
              className={control}
              type="date"
              max={date(1)}
              value={end}
              onChange={(e) => finish(e.target.value)}
            />
          </label>
        </div>
      )}
      <p className="text-xs text-secondary">
        {t(
          "India time · Opted-in activity only. Estimates use browser IDs and 30-minute tab sessions. QR visits count tagged page views. Changes compare the previous equal date range.",
          "भारतीय समय · केवल सहमति वाली गतिविधि। अनुमान ब्राउज़र आईडी और 30 मिनट के टैब सत्र पर आधारित हैं। QR विज़िट टैग किए गए पेज व्यू हैं। तुलना पिछली समान अवधि से है।",
        )}
      </p>
      {from &&
      to &&
      from <= to &&
      to <= date(1) &&
      Date.parse(to) - Date.parse(from) < 366 * day ? (
        <Results from={from} to={to} />
      ) : (
        <p role="alert">
          {t(
            "Choose up to 366 days ending by today.",
            "आज तक के अधिकतम 366 दिन चुनें।",
          )}
        </p>
      )}
    </section>
  );
}
function Results({ from, to }: { from: string; to: string }) {
  const { hindi, number } = useIndia(),
    t = (a: string, b: string) => (hindi ? b : a),
    ui = useCopy(),
    { data } = useOwner();
  const { value: r, pending } = useResource<Report>(
    "analytics/website?from=" + from + "&to=" + to,
  );
  if (!r) return pending;
  const empty = (
    <p className="text-sm text-secondary">
      {t("No recorded activity", "कोई गतिविधि दर्ज नहीं है")}
    </p>
  );
  function rank(title: string, items: Rank) {
    const max = Math.max(...items.map((x) => x.value), 1);
    return (
      <article className="surface min-w-0" key={title}>
        <h3>{title}</h3>
        {!items.length && empty}
        {items.map(({ _id, value }) => (
          <div key={_id} className="my-3 text-sm">
            <div className="flex justify-between gap-2">
              <span className="wrap-anywhere">{_id}</span>
              <b>{number(value)}</b>
            </div>
            <div className="rounded-full h-2 mt-1 bg-muted">
              <div
                className="origin-left h-full rounded-full bg-gradient-to-r from-plum-700 to-plum-300 motion-safe:animate-[grow-bar_.5s_ease-out]"
                style={{ width: (value / max) * 100 + "%" }}
              />
            </div>
          </div>
        ))}
      </article>
    );
  }
  const list = (v: Values, labels: Record<string, string>) =>
    Object.entries(labels)
      .map(([k, _id]) => ({ _id, value: v[k] ?? 0 }))
      .sort((a, b) => b.value - a.value);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        {metrics.map(([key, en, hi]) => {
          const value = r.totals[key] ?? 0,
            prior = r.previous?.[key],
            missing =
              ["sessions", "unique"].includes(key) &&
              r.totals[key] === undefined;
          return (
            <div key={key} className="bg-card rounded-2xl border p-4">
              <p className="text-sm text-secondary">{t(en, hi)}</p>
              <strong className="text-2xl tabular-nums">
                <Counter value={missing ? "—" : number(value)} />
              </strong>{" "}
              {!!prior && !missing && (
                <small className="font-semibold">
                  {value > prior ? "+" : ""}
                  {((value / prior - 1) * 100).toFixed(1)}%
                </small>
              )}
            </div>
          );
        })}
      </div>
      <div className="grid md:grid-cols-2 gap-4 min-w-0">
        {(["visitors", "views"] as const).map((k) => {
          const title =
            k === "views"
              ? t("Daily page views", "दैनिक पेज व्यू")
              : t("Daily visitors (est.)", "दैनिक विज़िटर (अनुमान)");
          return (
            <article className="surface min-w-0" key={k}>
              <h3>{title}</h3>
              {r.daily.some((d) => d[k]) ? (
                <Chart
                  reduce={data.preferences?.reduce}
                  mode={r.daily.length < 3 ? "bars" : "area"}
                  rows={r.daily.map((d) => ({ name: d.name, value: d[k] }))}
                  fields={{ value: title }}
                />
              ) : (
                empty
              )}
            </article>
          );
        })}
        {rank(
          t("Most visited pages", "लोकप्रिय पेज"),
          list(
            r.pages,
            Object.fromEntries(
              Object.entries(pages)
                .filter(([k]) => r.pages[k])
                .map(([k, v]) => [k, ui(v)]),
            ),
          ),
        )}
        {rank(
          t("Contact actions", "संपर्क"),
          list(
            r.totals,
            Object.fromEntries(
              metrics.slice(5, 8).map(([k, a, b]) => [k, t(a, b)]),
            ),
          ),
        )}
        {rank(
          t(
            "Top searches · exact public matches",
            "शीर्ष खोज · सटीक सार्वजनिक मिलान",
          ),
          r.matched,
        )}
        {rank(t("Most viewed medicines", "सबसे अधिक देखी गई दवाएँ"), r.detail)}
        {rank(
          t("Devices", "डिवाइस"),
          list(r.devices, {
            mobile: t("Mobile", "मोबाइल"),
            desktop: t("Desktop", "डेस्कटॉप"),
            tablet: t("Tablet", "टैबलेट"),
          }),
        )}
        {rank(
          t("Traffic sources", "ट्रैफ़िक स्रोत"),
          list(r.sources, {
            qr: "QR",
            referral: t("Referral", "रेफ़रल"),
            direct: t("Direct / internal / unknown", "सीधा / आंतरिक / अज्ञात"),
          }),
        )}
      </div>
    </>
  );
}
