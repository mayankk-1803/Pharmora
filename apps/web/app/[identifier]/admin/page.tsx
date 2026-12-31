"use client";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CurtainLink as Link, swashTab } from "@/app/transitions";
import { useNow } from "next-intl";
import { useCopy, useIndia } from "@/i18n/copy";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Clock3,
  Plus,
  TriangleAlert,
} from "lucide-react";
import type { Dashboard } from "@pharmora/types";
import { Widgets } from "./widgets";
import { Counter } from "../../motion";
import { Avatar } from "./uploads";
import { ViewSite } from "./welcome";
import { websiteState } from "./sections";
import { useOwner, useResource } from "./controls";
import { sections } from "./sections";
const Chart = dynamic(() => import("../_reports/charts"), { ssr: false });
type Count = { name: string; value: number };
type HistoryData = {
  daily: {
    name: string;
    visits: number;
    qr: number;
    added: number;
    deducted: number;
  }[];
  searches: Count[];
  visits: number;
};
type Stock = {
  categories: Count[];
  low: { name: string; available: number; threshold: number }[];
  expiry: { name: string; expired: number; soon: number }[];
  archived: number;
};
function Progress({ setup: s }: { setup: Dashboard["setup"] }) {
  const ui = useCopy();

  return (
    <>
      <div className="flex justify-between items-center">
        <span>
          {s.completed} {ui("of")} {s.total} {ui("available steps")}
        </span>
        <strong className="text-xl">
          <Counter value={s.percentage + "%"} />
        </strong>
      </div>
      <progress
        aria-label={ui("Pharmacy setup")}
        value={s.percentage}
        max={100}
        className="my-3 w-full h-2 accent-primary"
      />
      <ul>
        {s.items
          .filter((i) => i.state !== "Unavailable")
          .map((i) => {
            const Icon =
              i.state === "Completed"
                ? CheckCircle2
                : i.state === "Pending"
                  ? Circle
                  : Clock3;
            return (
              <li key={i.label} className="flex items-center gap-2 py-2">
                <Icon
                  size={16}
                  className={
                    i.state === "Completed"
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-secondary"
                  }
                />
                {ui(i.label)}
                <span className="ml-auto text-xs text-secondary">
                  {ui(i.state)}
                </span>
              </li>
            );
          })}
      </ul>
      <p className="mt-4 text-secondary text-xs">
        {ui(
          "Only available steps count. Setup progress does not assess regulatory compliance.",
        )}
      </p>
    </>
  );
}

export default function DashboardPage() {
  const { data, base, profile } = useOwner(),
    ui = useCopy();
  if (data.role === "PHARMACY_OWNER") return <Overview />;
  return (
    <div className="desk">
      <h1>
        {data.pharmacy.name} · {profile.fullName}
      </h1>
      <p>{ui(data.role)}</p>
      <div className="duo">
        {sections
          .filter((x) => data.permissions?.includes(x.path))
          .map((x) => (
            <Link key={x.path} href={base + "/" + x.path} className="surface">
              <x.icon />
              <h2>{ui(x.label)} ↗</h2>
              {x.path === "inventory" && data.metrics.inventory?.count}
              {x.path === "compliance" && (
                <p>
                  {ui("Critical findings")} ·{" "}
                  {data.metrics.compliance?.critical ?? "—"}
                </p>
              )}
            </Link>
          ))}
      </div>
    </div>
  );
}
function Overview() {
  const { data, base, profile } = useOwner(),
    ui = useCopy(),
    { hindi } = useIndia(),
    t = (en: string, hi: string) => (hindi ? hi : ui(en));
  const now = useNow(),
    iso = (n: number) =>
      new Date(now.getTime() + 19800000 - n * 86400000)
        .toISOString()
        .slice(0, 10),
    today = iso(0);
  const [period, setPeriod] = useState("7"),
    [dates, setDates] = useState([iso(6), today]),
    [detail, setDetail] = useState(""),
    [qr, setQr] = useState(false);
  const [from, to] = period === "custom" ? dates : [iso(+period - 1), today];
  const history = useResource<HistoryData>(
      "dashboard/analytics?from=" + from + "&to=" + to,
    ),
    stock = useResource<Stock>("dashboard/inventory-overview"),
    publish = useResource<{
      checks: { ok: boolean; required: boolean; label: string }[];
    }>("publishing/readiness");
  const p = data.pharmacy,
    a = data.metrics.inventory,
    c = data.metrics.compliance as
      | (Dashboard["metrics"]["compliance"] & {
          categoryScores?: Record<string, number | null>;
        })
      | null,
    score = c?.overallScore,
    pref = data.preferences,
    show = (k: string) => !pref || pref.charts.includes(k),
    reduce = pref?.reduce;
  const inv = base + "/inventory",
    h = history.value,
    b = stock.value;
  const stamp = (date: Date, clock = false) =>
    new Intl.DateTimeFormat(hindi ? "hi-IN" : "en-IN", {
      dateStyle: pref?.date ?? "medium",
      timeZone: pref?.timezone ?? "Asia/Kolkata",
      ...(clock ? { timeStyle: "short", hour12: pref?.clock !== "24" } : {}),
    }).format(date);
  const tabs = [
    ["categories", t("Medicine categories", "दवा श्रेणियाँ")],
    ["expiry", t("Expiry by warning window", "चेतावनी अवधि अनुसार समाप्ति")],
    ["searches", t("Top exact searches", "प्रमुख सटीक खोजें")],
  ].filter(([k]) => show(k) && (a.count || k === "searches"));
  const selected = tabs.find(([k]) => k === detail)?.[0] ?? tabs[0]?.[0];
  const alerts: [string, number | undefined, string][] = [
    [t("Critical findings", "गंभीर निष्कर्ष"), c?.critical, "compliance"],
    [ui("Out of stock"), a.out, "inventory?filter=OUT_OF_STOCK"],
    [ui("Expiring batches"), a.soon, "inventory?filter=soon"],
    [ui("Expired batches"), a.expired, "inventory?filter=expired"],
    [ui("Drug licences"), c?.licenceExpiries, "licences"],
    [ui("Pharmacist registrations"), c?.registrationExpiries, "pharmacists"],
    [ui("Low stock"), a.low, "inventory?filter=LOW_STOCK"],
    [
      t("Pending invitations", "लंबित आमंत्रण"),
      data.pending,
      "staff?invitations=1",
    ],
    [
      ui("Website information needed"),
      publish.value?.checks?.filter((x) => x.required && !x.ok).length,
      "publishing",
    ],
  ];
  const issues = alerts.filter(([, v]) => v);
  const chartQr = show("qr") && (qr || !show("traffic"));
  const desk = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (
        reduce ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      const panels = desk.current?.querySelectorAll(
        ":scope > .kpis, :scope > .duo > section",
      );
      if (panels?.length)
        gsap.from(panels, {
          y: 10,
          opacity: 0.65,
          stagger: 0.045,
          duration: 0.32,
          ease: "power2.out",
          clearProps: "opacity,transform",
        });
    },
    { scope: desk, dependencies: [reduce], revertOnUpdate: true },
  );
  const add = (
    <Link className="primary" href={inv + "?add=1"}>
      <Plus size={17} />
      {ui("Add medicine")}
    </Link>
  );
  return (
    <div ref={desk} className="desk">
      <div className="cluster">
        <Avatar
          name={p.name}
          path={data.logo ? "profile/self/media/" + data.logo : undefined}
        />
        <div className="mr-auto">
          <p className="text-secondary">
            {t("Welcome back", "स्वागत है")}, {profile.fullName.split(" ")[0]} ·{" "}
            {stamp(now)}
          </p>
          <h1>{p.name}</h1>
        </div>
        <span className="badge">{ui(websiteState(data.website?.status))}</span>
      </div>
      <section className="surface">
        <h2>{ui("Quick actions")}</h2>
        <div className="cluster">
          {data.permissions?.includes("manage") && add}
          {data.permissions?.includes("adjust") && (
            <Link className="primary" href={inv + "?stock=add"}>
              {ui("Add Stock")}
            </Link>
          )}
          {[
            ["imports", "Import medicines"],
            ["profile", "Edit pharmacy"],
            [
              "publishing",
              data.website?.status === "PUBLISHED"
                ? "Update website"
                : "Publish website",
            ],
          ].map(([path, title]) => (
            <Link
              className="min-h-11 inline-flex items-center underline underline-offset-4"
              key={path}
              href={base + "/" + path}
            >
              {ui(title)}
            </Link>
          ))}
          {data.website?.status === "PUBLISHED" ? (
            <a
              className="min-h-11 inline-flex items-center underline"
              target="_blank"
              rel="noopener noreferrer"
              href={data.website.publicPath}
            >
              {ui("View live website")}
            </a>
          ) : (
            <ViewSite />
          )}
        </div>
      </section>
      <div className="cluster">
        <div className="segments">
          {[
            ["1", ui("Today")],
            ["7", t("7 days", "7 दिन")],
            ["30", t("30 days", "30 दिन")],
            ["custom", t("Custom", "अन्य")],
          ].map(([k, v]) => (
            <button
              key={k}
              aria-pressed={period === k}
              onClick={() => setPeriod(k)}
            >
              {v}
            </button>
          ))}
        </div>
        {period === "custom" &&
          dates.map((d, i) => (
            <input
              key={i}
              aria-label={ui(i ? "To" : "From")}
              type="date"
              value={d}
              max={i ? today : to}
              min={
                i
                  ? from
                  : new Date(Date.parse(to) - 365 * 86400000)
                      .toISOString()
                      .slice(0, 10)
              }
              onChange={(e) => {
                const d = e.target.value;
                if (!d || !e.target.validity.valid) return;
                setDates(
                  i
                    ? [
                        Date.parse(d) - Date.parse(from) >= 366 * 86400000
                          ? new Date(Date.parse(d) - 365 * 86400000)
                              .toISOString()
                              .slice(0, 10)
                          : from,
                        d,
                      ]
                    : [d, to],
                );
              }}
            />
          ))}
        <Link href={base + "/analytics"} className="ml-auto accent">
          {ui("Analytics")} ↗
        </Link>
      </div>
      <Widgets key={base + profile.id} scope={base + profile.id}>
        {[
          [ui("Medicines"), a.count, inv],
          [t("Available now", "अभी उपलब्ध"), a.inStock + a.low, inv],
          [ui("Low stock"), a.low, inv + "?filter=LOW_STOCK"],
          [ui("Expiring soon"), a.soon, inv + "?filter=soon"],
        ]
          .concat([
            [
              t("Website visits", "वेबसाइट विज़िट"),
              h?.visits ?? "—",
              base + "/analytics",
            ],
            [
              ui("Pharmacy Readiness"),
              score == null ? "—" : score + "%",
              base + "/compliance",
            ],
          ])
          .map(([name, value, url]) => (
            <Link key={name} href={String(url)}>
              {name}
              <strong>
                <Counter value={String(value)} />
              </strong>
            </Link>
          ))}
      </Widgets>
      {!a.count && (
        <div className="surface cluster">
          <p className="mr-auto">
            {t(
              "Your inventory is empty. Add a medicine to start tracking stock.",
              "स्टॉक देखने के लिए पहली दवा जोड़ें।",
            )}
          </p>
          {add}
        </div>
      )}
      <div className="duo">
        {(show("traffic") || show("qr")) && (
          <section className="surface">
            <div className="cluster">
              <h2 className="mr-auto">
                {chartQr ? ui("QR visits") : ui("Website visits")}
              </h2>
              {show("traffic") && show("qr") && (
                <div className="segments">
                  {[false, true].map((x) => (
                    <button
                      key={String(x)}
                      aria-pressed={qr === x}
                      onClick={() => setQr(x)}
                    >
                      {x ? "QR" : t("All", "सभी")}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <small>
              {from} — {to} · IST
            </small>
            {h ? (
              <Chart
                reduce={reduce}
                key={String(chartQr) + from + to}
                rows={h.daily}
                fields={
                  chartQr
                    ? { qr: ui("QR visits") }
                    : { visits: ui("Website visits") }
                }
                mode={chartQr ? "line" : "area"}
              />
            ) : (
              history.pending
            )}
          </section>
        )}
        {!!a.count && show("stock") && (
          <section className="surface">
            <h2>{t("Availability now", "वर्तमान उपलब्धता")}</h2>
            {b ? (
              <Chart
                reduce={reduce}
                mode="donut"
                fields={{ value: ui("Medicines") }}
                rows={[
                  {
                    name: ui("In stock"),
                    value: a.inStock,
                    href: inv + "?filter=IN_STOCK",
                  },
                  {
                    name: ui("Low stock"),
                    value: a.low,
                    href: inv + "?filter=LOW_STOCK",
                  },
                  {
                    name: ui("Out of stock"),
                    value: a.out,
                    href: inv + "?filter=OUT_OF_STOCK",
                  },
                  {
                    name: t("Unavailable · archived", "अनुपलब्ध · संग्रहित"),
                    value: b.archived,
                    href: inv + "?archived=true",
                  },
                ]}
              />
            ) : (
              stock.pending
            )}
          </section>
        )}
        {!!a.count && show("movement") && (
          <section className="surface">
            <h2>{t("Stock movement", "स्टॉक में बदलाव")}</h2>
            <small>
              {from} — {to} · IST
            </small>
            {h ? (
              <Chart
                reduce={reduce}
                mode="bars"
                fields={{
                  added: t("Added", "जोड़ा"),
                  deducted: t("Deducted", "घटाया"),
                }}
                rows={h.daily}
              />
            ) : (
              history.pending
            )}
          </section>
        )}
        {show("readiness") && (
          <section className="surface">
            <h2>
              <Link href={base + "/compliance"}>
                {ui("Compliance readiness")} ↗
              </Link>
            </h2>
            {score == null ? (
              ui("Not assessed")
            ) : (
              <Chart
                reduce={reduce}
                mode="radial"
                fields={{ value: "%" }}
                rows={[
                  {
                    name: t("Ready", "तैयार"),
                    value: score,
                    href: base + "/compliance",
                  },
                  {
                    name: t("Remaining", "शेष"),
                    value: 100 - score,
                    href: base + "/compliance",
                  },
                ]}
              />
            )}
            <details>
              <summary>{t("Category scores", "श्रेणी अंक")}</summary>
              {Object.entries(c?.categoryScores ?? {}).map(([k, v]) => (
                <div className="cluster" key={k}>
                  {ui(k)}
                  <progress
                    className="ml-auto accent-primary"
                    value={v ?? 0}
                    max={100}
                  />
                  {v == null ? "—" : v + "%"}
                </div>
              ))}
            </details>
          </section>
        )}
      </div>
      <div className="duo">
        <section className="surface">
          <h2>
            <Link href={base + "/activity"}>{ui("Recent activity")} ↗</Link>
          </h2>
          {data.recentActivity.map((r, i) => (
            <div className="event" key={i}>
              <Activity size={16} />
              {ui(r.description)}
              <small>{stamp(new Date(r.at), true)}</small>
            </div>
          ))}
          {!data.recentActivity.length && ui("No records found")}
        </section>
        <section className="surface">
          <h2>
            <TriangleAlert className="inline text-amber-600" size={19} />{" "}
            {t("Priority alerts", "प्राथमिक चेतावनियाँ")}
          </h2>
          {issues.map(([label, n, path]) => (
            <Link key={path} className="event" href={base + "/" + path}>
              {label}
              <b className="ml-auto">{n}</b>
              <ArrowUpRight size={16} />
            </Link>
          ))}
          {!c && <Link href={base + "/compliance"}>{ui("Not assessed")}</Link>}
          {!publish.value
            ? publish.pending
            : !issues.length &&
              c &&
              t("No priority alerts", "कोई प्राथमिक चेतावनी नहीं")}
        </section>
      </div>
      {!!a.low && (
        <section className="surface">
          <h2>
            <Link href={inv + "?filter=LOW_STOCK"}>{ui("Low stock")} ↗</Link>
          </h2>
          {b ? (
            <table>
              <thead>
                <tr>
                  <th>{ui("Medicine")}</th>
                  <th>{ui("Available")}</th>
                  <th>{ui("Threshold")}</th>
                </tr>
              </thead>
              <tbody>
                {b.low.map((r, i) => (
                  <tr key={i}>
                    <td>{r.name}</td>
                    <td>{r.available}</td>
                    <td>{r.threshold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            stock.pending
          )}
        </section>
      )}
      {!!tabs.length && (
        <details className="surface">
          <summary>
            {t("Inventory breakdown & searches", "स्टॉक विवरण और खोजें")}
          </summary>
          <div className="segments">
            {tabs.map(([k, title]) => (
              <button
                key={k}
                aria-pressed={selected === k}
                onClick={(e) => {
                  if (selected !== k)
                    swashTab(e.currentTarget, "dashboard:" + k, () =>
                      setDetail(k),
                    );
                }}
              >
                {title}
              </button>
            ))}
          </div>
          {selected === "searches" ? (
            h ? (
              <>
                <small>
                  {from} — {to}
                </small>
                <Chart
                  reduce={reduce}
                  mode="rank"
                  fields={{ value: ui("Medicine searches") }}
                  rows={h.searches.map((r) => ({
                    ...r,
                    href: inv + "?q=" + encodeURIComponent(r.name.slice(0, 80)),
                  }))}
                />
              </>
            ) : (
              history.pending
            )
          ) : b ? (
            <>
              <small>{ui("Current inventory")}</small>
              {selected === "categories" ? (
                <Chart
                  reduce={reduce}
                  mode="rank"
                  fields={{ value: ui("Medicines") }}
                  rows={b.categories.map((r) => ({
                    ...r,
                    href: inv + "?category=" + encodeURIComponent(r.name),
                  }))}
                />
              ) : (
                <Chart
                  reduce={reduce}
                  mode="stack"
                  fields={{
                    expired: ui("Expired batches"),
                    soon: ui("Expiring batches"),
                  }}
                  rows={b.expiry.map((r) => ({
                    ...r,
                    href: inv + "?warningDays=" + parseInt(r.name, 10),
                  }))}
                />
              )}
            </>
          ) : (
            stock.pending
          )}
        </details>
      )}
      <details className="surface" open={data.setup.percentage < 100}>
        <summary>
          {ui("Pharmacy setup")} · {data.setup.completed}/{data.setup.total}
        </summary>
        <Progress setup={data.setup} />
      </details>
    </div>
  );
}
