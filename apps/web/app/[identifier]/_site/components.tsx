"use client";
import { DirectoryVisual } from "./directory-visual";
import styles from "./website.module.css";
import { Pill, Users, CalendarDays } from "lucide-react";
import { Zoom } from "./gallery";
import { ExpandingCard } from "./expand";
import { useCopy } from "@/i18n/copy";

import { useEffect, useState, type ReactNode } from "react";
import { useIndia } from "@/i18n/copy";
import Image from "next/image";
import {
  Clock3,
  MapPin,
  Mail,
  Phone,
  MessageCircle,
  Shield,
  Store,
} from "lucide-react";
import { Card } from "@pharmora/ui";
import type {
  Hours,
  PharmacySite,
  WebMedicine,
  WebRecord,
} from "@pharmora/types";
export const action =
  "inline-flex justify-center items-center gap-2 rounded-xl bg-primary text-white px-4 min-h-11 py-2 text-sm font-semibold hover:brightness-110";
export const quiet =
  "inline-flex items-center justify-center gap-2 rounded-xl border bg-card px-4 py-2 min-h-11 text-sm font-semibold hover:bg-muted";
export function Portrait({
  src,
  person = "",
}: {
  src?: string;
  person?: string;
}) {
  const ui = useCopy();

  const [failed, setFailed] = useState<string>();
  return src && failed !== src ? (
    <Image
      src={src}
      onError={() => setFailed(src)}
      alt={ui("")}
      width={60}
      height={60}
      loading="lazy"
      unoptimized
      className="size-14 rounded-2xl object-contain bg-white shrink-0"
    />
  ) : (
    <span className="size-12 bg-muted text-primary grid place-items-center shrink-0 rounded-2xl">
      {person ? person.slice(0, 1) : <Store size={24} />}
    </span>
  );
}
function time(iso: string) {
  return Number(iso.slice(0, 2)) * 60 + Number(iso.slice(3));
}
function current(hours: Hours[]) {
  const now = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (name: string) => now.find((p) => p.type === name)?.value;
  const i = hours.findIndex((h) => h.day === part("weekday"));
  if (i < 0) return null;
  const minute = Number(part("hour")) * 60 + Number(part("minute"));
  const isOpen =
    hours[i].mode === "ALL_DAY" ||
    hours[i].intervals.some(
      (r) =>
        minute >= time(r.opens) &&
        (r.closes < r.opens || minute < time(r.closes)),
    ) ||
    hours[(i + hours.length - 1) % hours.length].intervals.some(
      (r) => r.closes < r.opens && minute < time(r.closes),
    );
  let next: { day: string; opens: string } | undefined;
  if (!isOpen)
    for (let offset = 0; offset <= hours.length; offset++) {
      const day = hours[(i + offset) % hours.length];
      const slots =
        day.mode === "ALL_DAY"
          ? ["00:00"]
          : day.mode === "CLOSED"
            ? []
            : day.intervals.map((r) => r.opens).sort();
      const opens = slots.find((t) => offset > 0 || time(t) > minute);
      if (opens) {
        next = { day: day.day, opens };
        break;
      }
    }
  return { i, isOpen, next };
}
export function HoursPanel({
  hours,
  summary = false,
  expanded = false,
}: {
  hours: Hours[];
  summary?: boolean;
  expanded?: boolean;
}) {
  const ui = useCopy();
  const { clock, hindi } = useIndia();
  const [now, set] = useState<ReturnType<typeof current>>(null);
  useEffect(() => {
    const update = () => set(current(hours));
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, [hours]);
  const today = now ? hours[now.i] : undefined;
  const line =
    today &&
    (today.mode === "ALL_DAY"
      ? ui("Open 24 hours")
      : today.mode === "CLOSED"
        ? ui("Closed")
        : today.intervals
            .map(
              (r) =>
                clock(r.opens) +
                " – " +
                clock(r.closes) +
                (r.closes < r.opens ? ui(" (next day)") : ""),
            )
            .join(", "));
  if (summary)
    return (
      <div data-today="" aria-live="polite">
        {now && today && (
          <>
            <strong key={String(now.isOpen)} data-open={now.isOpen}>
              {ui(now.isOpen ? "Open now" : "Closed now")}
            </strong>
            <span>
              {ui(today.day)} · {line} IST
              {now.next && (
                <>
                  {" "}
                  · {hindi ? "अगली बार खुलेगा" : "Opens"} {ui(now.next.day)}{" "}
                  {clock(now.next.opens)}
                </>
              )}
            </span>
          </>
        )}
      </div>
    );
  return (
    <Card className="p-5 @lg:p-7" data-hours="">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Clock3 size={20} />
          {ui("Opening hours")}
        </h2>
        {now && (
          <strong
            aria-live="polite"
            className={
              "text-xs px-3 py-1 rounded-full " +
              (now.isOpen ? "bg-emerald-100 text-emerald-900" : "bg-muted")
            }
          >
            {now.isOpen ? ui("Open now") : ui("Closed now")}
          </strong>
        )}
      </div>
      <details>
        <summary className="py-3 font-semibold">
          {expanded
            ? hindi
              ? "सप्ताह का समय"
              : "This week’s hours"
            : hindi
              ? "पूरे सप्ताह का समय"
              : "Weekly schedule"}
          {today && !expanded && (
            <small className="block font-normal">
              {ui(today.day)} · {line}
            </small>
          )}
        </summary>
        <dl>
          {hours.map((h, i) => (
            <div
              key={h.day}
              aria-current={i === now?.i ? "date" : undefined}
              className={
                "flex flex-wrap justify-between border-t py-2.5 gap-2 text-sm " +
                (i === now?.i ? "font-bold" : "")
              }
            >
              <dt>{ui(h.day)}</dt>
              <dd className="text-right">
                {h.mode === "ALL_DAY"
                  ? ui("Open 24 hours")
                  : h.mode === "CLOSED"
                    ? ui("Closed")
                    : h.intervals.map((r) => (
                        <div key={r.opens}>
                          {clock(r.opens)} – {clock(r.closes)}
                          {r.closes < r.opens ? ui(" (next day)") : ""}
                        </div>
                      ))}
              </dd>
            </div>
          ))}
        </dl>
      </details>
      <p className="text-secondary text-xs mt-3">
        {ui("Local time · Asia/Kolkata (IST)")}
      </p>
    </Card>
  );
}
export function Contact({ site: s }: { site: PharmacySite }) {
  const ui = useCopy();

  return (
    <Card data-contact="" className="p-5 @lg:p-7 grid content-start gap-5">
      <h2 className="font-bold text-xl">
        {ui("Visit")} {s.name}
      </h2>
      {s.address && (
        <address className="not-italic flex gap-3">
          <MapPin className="shrink-0 text-primary" />
          {s.address}
        </address>
      )}
      {s.phone && (
        <a
          className="flex gap-3 hover:underline"
          href={"tel:" + s.phone.replace(/[^+0-9]/g, "")}
        >
          <Phone className="shrink-0 text-primary" />
          {s.phone}
        </a>
      )}
      {s.email && (
        <a
          className="flex gap-3 hover:underline"
          href={"mailto:" + encodeURIComponent(s.email).replace("%40", "@")}
        >
          <Mail className="shrink-0 text-primary" />
          {s.email}
        </a>
      )}
      <div className="flex gap-2 flex-wrap">
        {s.address && (
          <a
            data-liquid="full"
            className={action}
            rel="noreferrer"
            target="_blank"
            href={
              "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(s.address)
            }
          >
            {ui("Get directions")}
          </a>
        )}
        {s.whatsapp && (
          <a
            className={quiet}
            href={"https://wa.me/" + s.whatsapp}
            rel="noreferrer"
            target="_blank"
          >
            <MessageCircle size={16} />
            {ui("WhatsApp")}
          </a>
        )}
      </div>
    </Card>
  );
}
export function OverviewStats({ site: s }: { site: PharmacySite }) {
  const { hindi, number } = useIndia();
  const years =
    s.year && /^\d{4}$/.test(s.year)
      ? new Date().getUTCFullYear() - Number(s.year)
      : 0;
  const stats = [
    [s.medicineCount, hindi ? "सूचीबद्ध दवाएँ" : "Listed medicines", Pill],
    [s.records?.total, hindi ? "दवा लाइसेंस" : "Drug licences", Shield],
    [s.professionals?.total, hindi ? "फ़ार्मासिस्ट" : "Pharmacists", Users],
    [
      years > 0 ? years : undefined,
      hindi ? "स्थापना से वर्ष (लगभग)" : "Years since opening (approx.)",
      CalendarDays,
    ],
  ] as const;
  return (
    <dl className={styles.stats}>
      {stats.map(([value, label, Icon], i) =>
        value === undefined ? null : (
          <div key={label}>
            <Icon size={20} aria-hidden />
            <dt>{label}</dt>
            <dd style={{ animationDelay: i * 70 + "ms" }}>{number(value)}</dd>
          </div>
        ),
      )}
    </dl>
  );
}
export function About({
  site: s,
  title,
}: {
  site: PharmacySite;
  title?: string;
}) {
  const { hindi } = useIndia();
  const fields = [
    [
      Phone,
      hindi ? "फ़ोन" : "Phone",
      s.phone,
      "tel:" + s.phone.replace(/[^+0-9]/g, ""),
    ],
    [Mail, hindi ? "ईमेल" : "Email", s.email, "mailto:" + s.email],
    [Store, hindi ? "अस्पताल" : "Hospital", s.hospital],
    [Store, hindi ? "विभाग" : "Department", s.department],
    [MapPin, hindi ? "इकाई का स्थान" : "Unit location", s.unitLocation],
  ] as const;
  if (!fields.some(([, , value]) => value)) return null;
  return (
    <section data-story="" className={styles.business}>
      <h2>{title || (hindi ? "फ़ार्मेसी की जानकारी" : "Pharmacy information")}</h2>
      <dl>
        {fields.map(([Icon, label, value, href]) =>
          value ? (
            <div key={label}>
              <dt>
                <Icon size={16} />
                {label}
              </dt>
              <dd>
                {href ? (
                  <a className="underline" href={href}>
                    {value}
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          ) : null,
        )}
      </dl>
    </section>
  );
}
export function Amenities({ site: s }: { site: PharmacySite }) {
  const ui = useCopy();

  return (
    <>
      {(["services", "facilities"] as const).map(
        (k) =>
          s[k].length > 0 && (
            <section data-amenities="" key={k}>
              <h2 className="text-xl font-bold capitalize mb-3">{ui(k)}</h2>
              <ul className="flex gap-2 flex-wrap">
                {s[k].map((name, i) => (
                  <li key={i} className="bg-muted rounded-xl py-2 px-4">
                    {name}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  );
}
export function Section({
  title,
  children,
  link,
}: {
  title: string;
  children: ReactNode;
  link?: ReactNode;
}) {
  const ui = useCopy();

  return (
    <section className="grid gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-2xl font-bold tracking-tight">{ui(title)}</h2>
        {link}
      </div>
      {children}
    </section>
  );
}
export function Credential({
  record: r,
  index = 0,
}: {
  record: WebRecord;
  index?: number;
}) {
  const ui = useCopy();
  const { day } = useIndia();
  const frame = (
    <div data-record-image={r.name ? "portrait" : "document"}>
      {r.photo ? (
        <Zoom
          src={r.photo}
          label={r.name || r.category || ui("Drug licences")}
        />
      ) : (
        <DirectoryVisual page={r.name ? "pharmacist" : "licence"} />
      )}
    </div>
  );
  return (
    <ExpandingCard
      home
      credential
      code={(r.name ? "team" : "licence") + index}
      label={r.name || r.category || ui("Details")}
      className="p-5 flex flex-col gap-3"
      summary={
        <>
          <div data-record-summary="">
            {frame}
            <div className="min-w-0 grid gap-2">
              {" "}
              <h3 className="text-lg font-bold">{r.name || r.category}</h3>
              {r.name ? (
                <p>
                  {[r.qualification, r.designation, r.state]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : (
                <p>{[r.authority, ui(r.status)].filter(Boolean).join(" · ")}</p>
              )}
              {r.number && (
                <p>
                  {ui(r.name ? "Registration" : "Licence number")} · {r.number}
                </p>
              )}
              {!r.name && (
                <p>
                  {ui(r.validity === "RENEWAL" ? "Renewal due" : "Validity")} ·{" "}
                  {day(r.due) ||
                    ui(r.validity === "NONE" ? "No date specified" : "Unknown")}
                </p>
              )}
            </div>
          </div>
        </>
      }
    >
      <div data-record-summary="">
        {frame}
        <div>
          <h3 className="font-bold text-lg">{r.name || r.category}</h3>
          {r.primary && (
            <p className="text-sm font-semibold text-secondary">
              {ui("Primary pharmacist")}
            </p>
          )}
        </div>
      </div>
      {r.state && <p className="text-secondary text-sm">{r.state}</p>}
      {r.qualification && <p>{r.qualification}</p>}
      {r.designation && <p>{r.designation}</p>}
      <details open={!r.name}>
        <summary>{ui(r.name ? "Registration" : "Details")}</summary>
        <dl className="text-sm">
          {[
            [r.name ? "Registration" : "Licence number", r.number],
            ["Authority", r.authority],
            ["Issued", day(r.issued)],
            ["Recorded status", ui(r.status)],
            [
              "Validity",
              r.validity === "RENEWAL"
                ? "Renewal due " + day(r.due)
                : r.validity === "EXPIRY"
                  ? "Expires " + day(r.due)
                  : r.validity === "NONE"
                    ? "No date specified"
                    : "Unknown",
            ],
          ].map(
            ([label, v]) =>
              v && (
                <div
                  key={label}
                  className="flex flex-wrap justify-between gap-2 py-2 border-t"
                >
                  <dt className="text-secondary">{ui(label)}</dt>
                  <dd>{v}</dd>
                </div>
              ),
          )}
        </dl>
      </details>
    </ExpandingCard>
  );
}
export function Featured({ items }: { items: WebMedicine[] }) {
  const [filter, select] = useState("");
  const { hindi } = useIndia();
  const categories = Array.from(
    new Set(items.map((m) => m.category).filter(Boolean)),
  );
  const active = categories.includes(filter) ? filter : "";
  const results = items.filter((m) => !active || m.category === active);
  return (
    <>
      {categories.length > 1 && (
        <div
          data-filters=""
          role="group"
          aria-label={hindi ? "दवा श्रेणी" : "Featured categories"}
        >
          {["", ...categories].map((k) => (
            <button
              type="button"
              aria-pressed={active === k}
              key={k}
              onClick={() => select(k)}
            >
              {k || (hindi ? "सभी" : "All")}
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite">
        <Medicines items={results.slice(0, 8)} source={items} />
      </div>
    </>
  );
}
export function Medicines({
  items,
  source = items,
}: {
  items: WebMedicine[];
  source?: WebMedicine[];
}) {
  const ui = useCopy();
  return (
    <>
      <p className="text-secondary text-sm">
        {ui(
          "Availability can change. Confirm directly with the pharmacy before visiting.",
        )}
      </p>
      {!items.length ? (
        <Card className="p-6">
          {ui(
            "No medicines to display. Try a different search or contact the pharmacy.",
          )}
        </Card>
      ) : (
        <div
          data-home-grid=""
          className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3"
        >
          {items.map((m, i) => (
            <HomeMedicineCard
              key={m.name + m.form + i}
              m={m}
              i={i}
              items={items}
              source={source}
            />
          ))}
        </div>
      )}
    </>
  );
}

function HomeMedicineCard({
  m,
  i,
  items,
  source,
}: {
  m: WebMedicine;
  i: number;
  items: WebMedicine[];
  source: WebMedicine[];
}) {
  const ui = useCopy(),
    india = useIndia();
  const strength = m.composition
    .split("\n")
    .map((line) => line.split("|").slice(1).join(" ").trim())
    .filter(Boolean)
    .join(" + ");
  const summary = (
    <>
      <div className="flex gap-2 justify-between flex-wrap items-center">
        <span className="text-xs font-semibold text-secondary">
          {m.category} · {m.form}
        </span>
        <span
          className={
            "rounded-full text-xs font-semibold py-1 px-3 " +
            (m.status === "IN_STOCK"
              ? "bg-emerald-100 text-emerald-900"
              : m.status === "LOW_STOCK"
                ? "bg-amber-100 text-amber-900"
                : "bg-muted")
          }
        >
          {ui(
            m.status
              .replaceAll("_", " ")
              .toLowerCase()
              .replace(/^./, (c) => c.toUpperCase()),
          ) +
            (/^(REPORTED_|NOT_RECENTLY)/.test(m.status)
              ? " · " + ui("Confirm directly with the pharmacy")
              : "")}
        </span>
      </div>
      <div>
        <h3 className="text-xl font-bold">{m.name}</h3>
        <p>
          {m.generic || m.composition.replaceAll("|", " ")}
          {m.generic && strength && " · " + strength}
        </p>
      </div>
      {m.lastUpdate && (
        <p className="pt-3 border-t mt-auto text-xs text-secondary">
          {ui("Last stock update ·")}{" "}
          {m.lastUpdate
            ? india.date(m.lastUpdate) + ui(" IST")
            : ui("Not recorded")}
        </p>
      )}
    </>
  );
  return (
    <ExpandingCard
      home
      code={"medicine" + source.indexOf(m)}
      previous={i > 0}
      next={i + 1 < items.length}
      label={m.name}
      summary={summary}
      className="p-5 flex flex-col gap-3"
    >
      <div className="flex gap-2 justify-between flex-wrap items-center">
        <span className="text-xs font-semibold text-secondary">
          {m.category} · {m.form}
        </span>
        <span
          className={
            "rounded-full text-xs font-semibold py-1 px-3 " +
            (m.status === "IN_STOCK"
              ? "bg-emerald-100 text-emerald-900"
              : m.status === "LOW_STOCK"
                ? "bg-amber-100 text-amber-900"
                : "bg-muted")
          }
        >
          {ui(
            m.status
              .replaceAll("_", " ")
              .toLowerCase()
              .replace(/^./, (c) => c.toUpperCase()),
          ) +
            (/^(REPORTED_|NOT_RECENTLY)/.test(m.status)
              ? " · " + ui("Confirm directly with the pharmacy")
              : "")}
        </span>
      </div>
      <div>
        <h3 className="text-xl font-bold">{m.name}</h3>
        <p>{m.generic}</p>
      </div>
      <details>
        <summary className="font-semibold text-sm py-2">
          {ui("Details")}
        </summary>
        <p className="text-sm whitespace-pre-line">
          {m.composition
            .split("\n")
            .map((line) =>
              line
                .split("|")
                .map((v) => v.trim())
                .join(" "),
            )
            .join("\n")}
        </p>
        <p className="text-sm text-secondary">{m.manufacturer}</p>
        <p className="text-sm">
          {[
            m.packaging,
            m.baseUnit,
            m.content,
            m.stripSize && m.stripSize + ui(" per strip"),
            m.boxSize && m.boxSize * (m.stripSize ?? 1) + ui(" per box"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </details>
      <p className="pt-3 border-t mt-auto text-xs text-secondary">
        {ui("Last stock update ·")}{" "}
        {m.lastUpdate
          ? india.date(m.lastUpdate) + ui(" IST")
          : ui("Not recorded")}
      </p>
    </ExpandingCard>
  );
}
