"use client";
import { useEffect, useState } from "react";
import { useCopy, useIndia } from "@/i18n/copy";
import { useNow } from "next-intl";
import { ChartColumn, ArrowRight } from "lucide-react";
import { Card, Button } from "@pharmora/ui";
import type { StockSummary } from "@pharmora/types";
type Values = Record<string, number>;
type Report = {
  daily: Record<string, Values>;
  sections: Values;
  inventory?: StockSummary;
};
const date = (time: number) =>
  new Date(time + 19800000).toISOString().slice(0, 10);
const control =
  "block rounded-xl bg-background border px-3 min-h-11 mt-1 max-w-full";
function label(day: string, mode: string) {
  if (mode === "Monthly") return day.slice(0, 7);
  if (mode === "Daily") return day;
  const d = new Date(day);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function Periods({
  report,
  from,
  to,
  platform,
}: {
  report: Report;
  from: string;
  to: string;
  platform: boolean;
}) {
  const ui = useCopy(),
    india = useIndia();
  const [mode, group] = useState("Daily"),
    [measure, select] = useState("Website visits");
  const keys = [
    "Website visits",
    "QR visits",
    "Medicine searches",
    "Publications",
    ...(platform
      ? [
          "Pharmacy registrations",
          "Active tenants",
          "Imports",
          "Failed imports",
          "Notifications",
          "Unread",
        ]
      : ["Unpublished"]),
  ];
  const totals: Values = {},
    series: Values = {};
  for (let time = Date.parse(from); time <= Date.parse(to); time += 86400000) {
    const d = new Date(time).toISOString().slice(0, 10),
      row = report.daily[d] ?? {},
      bucket = label(d, mode);
    for (const k of keys)
      totals[k] =
        k === "Active tenants"
          ? (row[k] ?? 0)
          : (totals[k] ?? 0) + (row[k] ?? 0);
    series[bucket] =
      measure === "Active tenants"
        ? (row[measure] ?? 0)
        : (series[bucket] ?? 0) + (row[measure] ?? 0);
  }
  const entries = Object.entries(series),
    max = Math.max(0, ...Object.values(series));
  const sections = Object.entries(report.sections).sort((a, b) => b[1] - a[1]);
  const stock = report.inventory;
  return (
    <>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {keys.map((k) => (
          <button
            key={k}
            className="text-left rounded-2xl border bg-card p-4 aria-pressed:ring-2 ring-primary"
            aria-pressed={measure === k}
            onClick={() => select(k)}
          >
            <span className="text-sm text-secondary">{ui(k)}</span>
            <strong className="block text-2xl tabular-nums">
              {india.number(totals[k] ?? 0)}
            </strong>
          </button>
        ))}
      </div>
      <Card className="p-5 min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold mr-auto">{ui(measure)}</h3>
          {["Daily", "Weekly", "Monthly"].map((k) => (
            <button
              key={k}
              className="rounded-xl px-3 min-h-11 text-sm aria-pressed:bg-primary aria-pressed:text-white"
              aria-pressed={mode === k}
              onClick={() => group(k)}
            >
              {ui(k)}
            </button>
          ))}
        </div>
        {!max ? (
          <p className="py-8 text-center text-secondary">
            {ui("No activity for this metric in the selected period.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <div className="flex gap-2 min-w-full w-max border-b">
              {entries.map(([day, value]) => {
                const formatted = india.date(
                  day.length === 7 ? day + "-01" : day,
                  day.length === 7
                    ? { month: "short", year: "2-digit" }
                    : { day: "numeric", month: "short" },
                );
                return (
                  <div
                    key={day}
                    className="min-w-14 flex-1 text-center text-xs flex flex-col justify-end gap-1 h-56"
                    title={day + " · " + value}
                  >
                    <strong>{india.number(value)}</strong>
                    <div
                      className="bg-gradient-to-t from-blue-700 to-blue-400 rounded-t-lg mx-auto w-8"
                      style={{
                        height: value ? Math.max(3, (160 * value) / max) : 0,
                      }}
                    />
                    <span className="text-secondary pb-2">{formatted}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <p className="text-sm text-secondary">
          {ui(
            "India dates. Weeks start on Monday. QR visits are tagged page views, not physical scans.",
          )}
        </p>
        {platform && (
          <p className="text-sm text-secondary">
            {ui(
              "Active tenants show period-end totals. Import and notification statuses reflect current records.",
            )}
          </p>
        )}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5 space-y-3">
          <h3 className="font-semibold">{ui("Most visited sections")}</h3>
          {!sections.length && (
            <p className="text-secondary">
              {ui("No website visits recorded for these dates.")}
            </p>
          )}
          {sections.map(([k, n]) => (
            <div key={k}>
              <div className="flex justify-between text-sm mb-1">
                <span>
                  {ui(
                    (
                      {
                        home: "Home",
                        licence: "Drug licences",
                        pharmacist: "Pharmacists",
                        medicines: "Medicines",
                        about: "About",
                        contact: "Contact",
                      } as Record<string, string>
                    )[k],
                  )}
                </span>
                <strong>{india.number(n)}</strong>
              </div>
              <div className="rounded-full h-2 bg-muted">
                <div
                  className="h-full rounded-full bg-teal-600"
                  style={{ width: (n / sections[0][1]) * 100 + "%" }}
                />
              </div>
            </div>
          ))}
        </Card>
        {stock && (
          <Card className="p-5 space-y-3">
            <h3 className="font-semibold">{ui("Inventory at report time")}</h3>
            {!stock.count ? (
              <p>{ui("No inventory records")}</p>
            ) : (
              Object.entries({
                "In stock": stock.inStock,
                "Low stock": stock.low,
                "Out of stock": stock.out,
                "Expiring batches": stock.soon,
                "Expired batches": stock.expired,
              }).map(([k, n]) => (
                <p
                  key={k}
                  className="flex justify-between text-sm border-b pb-2"
                >
                  {ui(k)}
                  <strong>{india.number(n)}</strong>
                </p>
              ))
            )}
          </Card>
        )}
      </div>
    </>
  );
}
export function Analytics({
  call,
  platform = false,
}: {
  call: <T>(path: string) => Promise<T>;
  platform?: boolean;
}) {
  const ui = useCopy(),
    now = useNow().getTime(),
    today = date(now);
  const [range, change] = useState({
      from: date(now - 29 * 86400000),
      to: today,
    }),
    [result, set] = useState<{
      range: typeof range;
      call: typeof call;
      report?: Report;
    }>();
  const current =
    result?.range === range && result.call === call ? result : undefined;
  const report = current?.report,
    error = current && !report;
  useEffect(() => {
    let live = true;

    void call<Report>("analytics?" + new URLSearchParams(range))
      .then((data) => {
        if (live) set({ range, call, report: data });
      })
      .catch(() => {
        if (live) set({ range, call });
      });
    return () => {
      live = false;
    };
  }, [range, call]);
  return (
    <section className="min-w-0 grid gap-5">
      <h2 className="text-2xl font-bold flex gap-2 items-center">
        <ChartColumn />
        {ui(platform ? "Platform analytics" : "Analytics")}
      </h2>
      <form
        className="flex flex-wrap gap-3 items-end text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          change({
            from: String(data.get("from")),
            to: String(data.get("to")),
          });
        }}
      >
        {(["from", "to"] as const).map((k) => (
          <label key={k}>
            {ui(k === "from" ? "From date" : "Through date")}
            <input
              type="date"
              name={k}
              required
              className={control}
              defaultValue={range[k]}
              max={today}
            />
          </label>
        ))}
        <Button>
          {ui("Apply filters")}
          <ArrowRight size={16} />
        </Button>
      </form>
      {error ? (
        <p role="alert">
          {ui("Unable to load. Select up to 366 days and retry.")}
        </p>
      ) : report ? (
        <Periods report={report} {...range} platform={platform} />
      ) : (
        <p role="status">{ui("Loading records")}</p>
      )}
    </section>
  );
}
