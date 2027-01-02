"use client";
import { CardGroup, ExpandingCard } from "../_site/expand";
import Documents from "./documents/page";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { WebsiteCard } from "./site-summary";
import { Pill, Boxes, FileUp, Files, LifeBuoy } from "lucide-react";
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
  TriangleAlert,
} from "lucide-react";
import type { Dashboard } from "@pharmora/types";
import { Widgets } from "./widgets";
import { Counter } from "../../motion";
import { Avatar } from "./uploads";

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
  const ui = useCopy(),
    { base } = useOwner();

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
                      ? "listing-saved text-emerald-700 dark:text-emerald-300"
                      : "text-secondary"
                  }
                />
                {ui(i.label)}
                <span className="ml-auto text-xs text-secondary">
                  {i.state === "Completed" ? (
                    ui(i.state)
                  ) : (
                    <Link
                      className="accent"
                      href={
                        base +
                        "/" +
                        (i.label === "Drug licence record"
                          ? "licences?add=1"
                          : i.label === "Active pharmacist"
                            ? "pharmacists?add=1"
                            : i.label === "Website customization"
                              ? "appearance"
                              : i.label === "Website publication"
                                ? "publishing"
                                : "profile")
                      }
                    >
                      {ui(
                        i.label.startsWith("Website")
                          ? "Review"
                          : i.label === "Pharmacy profile"
                            ? "Update"
                            : "Add",
                      )}{" "}
                      ↗
                    </Link>
                  )}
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
function Reminder({
  href,
  label,
  count,
}: {
  href: string;
  label: string;
  count: number;
}) {
  const present = useIsPresent();
  return (
    <motion.div
      layout="position"
      initial={false}
      exit={{
        height: 0,
        opacity: 0,
        transition: { delay: 0.16, duration: 0.23 },
      }}
    >
      {present ? (
        <Link className="event" href={href}>
          {label}
          <b className="ml-auto">{count}</b>
          <ArrowUpRight size={16} />
        </Link>
      ) : (
        <div className="event">
          <CheckCircle2 className="text-emerald-600" />
          {label}
        </div>
      )}
    </motion.div>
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
  ].filter(
    ([k]) =>
      show(k) &&
      (k === "searches"
        ? !!h?.searches.length
        : k === "expiry"
          ? b?.expiry.some((x) => x.soon || x.expired)
          : !!b?.categories.length),
  );
  const selected = tabs.find(([k]) => k === detail)?.[0] ?? tabs[0]?.[0];
  const alerts: [string, number | undefined, string][] = [
    [t("Critical findings", "गंभीर निष्कर्ष"), c?.critical, "compliance"],
    [ui("Out of stock"), a.out, "inventory?filter=OUT_OF_STOCK"],
    [ui("Expiring batches"), a.soon, "inventory?filter=soon"],
    [ui("Expired batches"), a.expired, "inventory?filter=expired"],
    [
      ui("Not recently confirmed"),
      a.staleListings,
      "inventory?filter=NOT_RECENTLY_CONFIRMED",
    ],
    [
      ui("Due within the reminder window"),
      data.summary.licences.soon,
      "licences?dateStatus=Soon",
    ],
    [
      ui("Recorded date passed"),
      data.summary.licences.passed,
      "licences?dateStatus=Passed",
    ],
    [
      ui("Pharmacist registrations"),
      Math.max(data.summary.pharmacists.review, c?.registrationExpiries ?? 0),
      "pharmacists",
    ],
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
        ":scope .task-card, :scope > .kpis, :scope > .duo > section",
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
  const tickets = useResource<
    { state: string; expiresAt: string; answer?: string }[]
  >("dashboard/assistance");
  const ticket = tickets.value?.find(
    (x) =>
      ["OPEN", "ASSIGNED", "ANSWERED"].includes(x.state) &&
      Date.parse(x.expiresAt) > now.getTime(),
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
      <WebsiteCard
        ready={
          !!publish.value?.checks.length &&
          publish.value.checks.every((x) => !x.required || x.ok)
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(
          [
            [
              "inventory?add=1",
              Pill,
              "Add Medicine",
              t(
                "Search the catalogue or enter details",
                "सूची में खोजें या विवरण भरें",
              ),
            ],
            [
              "inventory?focus=1",
              Boxes,
              "Update availability or stock",
              t("Find a medicine to update", "दवा खोजकर अपडेट करें"),
            ],
            [
              "imports",
              FileUp,
              "Upload Medicine List",
              t("Review a file before importing", "आयात से पहले फ़ाइल जाँचें"),
            ],
            [
              "documents",
              Files,
              "Upload Documents",
              t("Licences, certificates and photos", "लाइसेंस, प्रमाणपत्र और फ़ोटो"),
            ],
          ] as const
        ).map(([path, Icon, label, desc]) =>
          path === "documents" ? (
            <CardGroup key={path} name={ui(label)} phone="" preview>
              <ExpandingCard
                code="documents"
                className="surface task-card document-task"
                label={ui(label)}
                actionLabel={ui("Upload Documents")}
                summary={
                  <>
                    <Icon size={36} />
                    <strong>{ui(label)}</strong>
                    <small>{desc}</small>
                  </>
                }
              >
                <Documents />
              </ExpandingCard>
            </CardGroup>
          ) : (
            <Link
              className="surface task-card"
              key={path}
              href={base + "/" + path}
            >
              <Icon size={36} />
              <strong>{ui(label)}</strong>
              <small>{desc}</small>
            </Link>
          ),
        )}
      </div>
      <div id="help" className="cluster scroll-mt-24 text-sm">
        <LifeBuoy size={18} />
        <Link className="font-semibold underline" href={base + "/help"}>
          {ui("Help & Support")} ↗
        </Link>
        {ticket ? (
          <>
            <strong>
              {ticket.state === "OPEN"
                ? t("Guidance requested", "मदद माँगी गई")
                : ticket.state === "ASSIGNED"
                  ? t("Advisor assigned", "सलाहकार नियुक्त")
                  : t("Guidance available", "सुझाव मिला")}
            </strong>
            <Link href={base + "/" + (ticket.answer ?? "help")}>
              {t("View next step", "अगला चरण देखें")} ↗
            </Link>
          </>
        ) : (
          <Link href={base + "/help#request"}>
            {t("Request setup guidance", "सेटअप के लिए मदद लें")} ↗
          </Link>
        )}
      </div>
      <details className="surface" open={data.setup.percentage < 100}>
        <summary>
          {ui("Pharmacy setup")} · {data.setup.completed}/{data.setup.total}
        </summary>
        <Progress setup={data.setup} />
      </details>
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
          [
            t("Active licences · declared", "सक्रिय लाइसेंस · घोषित"),
            data.summary.licences.active ?? 0,
            base + "/licences",
          ],
          [
            ui("Pharmacists"),
            data.summary.pharmacists.total,
            base + "/pharmacists",
          ],
          [
            t("Alert categories", "चेतावनी श्रेणियाँ"),
            issues.length,
            base + "#alerts",
          ],
          [
            t("Available now", "अभी उपलब्ध"),
            a.inStock + a.low + (a.reportedAvailable ?? 0),
            inv,
          ],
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
      <div className="duo">
        <section className="surface">
          <h2>
            <Link href={base + "/activity"}>
              {ui("Recent Changes")} · {ui("View all")} ↗
            </Link>
          </h2>
          {data.recentActivity.slice(0, 4).map((r, i) => (
            <div className="event" key={i}>
              <Activity size={16} />
              {ui(r.description)}
              <small>{stamp(new Date(r.at), true)}</small>
            </div>
          ))}
          {!data.recentActivity.length && ui("No records found")}
        </section>
        <section id="alerts" className="surface scroll-mt-24">
          <h2>
            <TriangleAlert className="inline text-amber-600" size={19} />{" "}
            {t("Priority alerts", "प्राथमिक चेतावनियाँ")}
          </h2>
          <AnimatePresence initial={false} mode="sync">
            {issues
              .filter(
                ([, , path]) =>
                  path.startsWith("inventory") || path.startsWith("licences"),
              )
              .map(([label, n, path]) => (
                <Reminder
                  key={path}
                  href={base + "/" + path}
                  label={label}
                  count={n ?? 0}
                />
              ))}
          </AnimatePresence>
          {issues
            .filter(
              ([, , path]) =>
                !path.startsWith("inventory") && !path.startsWith("licences"),
            )
            .map(([label, n, path]) => (
              <Link className="event" key={path} href={base + "/" + path}>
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
      <div className="duo">
        {(show("traffic") || show("qr")) &&
          (!h || h.daily.some((day) => day.visits || day.qr)) && (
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
                    name: ui("Reported available"),
                    value: a.reportedAvailable ?? 0,
                    href: inv + "?filter=REPORTED_AVAILABLE",
                  },
                  {
                    name: ui("Reported unavailable"),
                    value: a.reportedUnavailable ?? 0,
                    href: inv + "?filter=REPORTED_UNAVAILABLE",
                  },
                  {
                    name: ui("Not recently confirmed"),
                    value: a.staleListings ?? 0,
                    href: inv + "?filter=NOT_RECENTLY_CONFIRMED",
                  },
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
        {!!a.count &&
          show("movement") &&
          (!h || h.daily.some((day) => day.added || day.deducted)) && (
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
    </div>
  );
}
