"use client";
import { LoadingLayout } from "@/app/loading-layout";
import { CopyButton } from "@/app/action-motion";
import { ExpandingCard, InDetail } from "./expand";
import { useContext } from "react";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Zoom } from "./gallery";

import { DirectoryVisual } from "./directory-visual";
import { gsap } from "gsap";
import {
  ArrowRight,
  Box,
  Package,
  Milk,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Copy,
  FlaskConical,
  GraduationCap,
  IdCard,
  Info,
  Maximize2,
  MapPin,
  MessageCircle,
  Phone,
  Pill,
  Plus,
  Search,
  Shield,
  Stethoscope,
  Syringe,
  Droplets,
  PackageOpen,
  Tablets,
  X,
  HeartPulse,
  Leaf,
  Baby,
  Sun,
  Eye,
} from "lucide-react";
import type {
  PharmacySite,
  WebMedicine,
  WebRecord,
  SitePage,
} from "@pharmora/types";
import { useIndia, useCopy } from "@/i18n/copy";
import { useEntrance } from "../../motion";
import { pages, type Search as Query } from "./routes";
import styles from "./directory.module.css";

type Page = "medicines" | "licence" | "pharmacist";
type Linker = (
  page: SitePage,
  label: ReactNode,
  css?: string,
  params?: Query,
) => ReactNode;
type Props = {
  pending: boolean;
  category?: string;
  page: Page;
  site: PharmacySite;
  image: string;
  link: Linker;
  search: Query;
  finder: ReactNode;
  pagination: ReactNode;
  disclaimer: string;

  children: ReactNode;
};
function useLabels() {
  const { hindi } = useIndia();
  return (en: string, hi: string) => (hindi ? hi : en);
}
function Details({ label, children }: { label: string; children: ReactNode }) {
  const initial = useContext(InDetail);
  const [open, set] = useState(initial);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = body.current;
    return () => {
      if (el) gsap.killTweensOf(el);
    };
  }, []);
  function toggle() {
    const el = body.current;
    if (!el) return;
    gsap.killTweensOf(el);
    set(!open);
    const height = el.offsetHeight;
    el.hidden = false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.hidden = open;
      el.style.height = "";
      return;
    }
    gsap.fromTo(
      el,
      { height },
      {
        height: open ? 0 : el.scrollHeight,
        duration: 0.25,
        ease: "power2.out",
        onComplete: () => {
          el.hidden = open;
          el.style.height = "";
        },
      },
    );
  }
  return (
    <div className={styles.details}>
      <button type="button" aria-expanded={open} onClick={toggle}>
        {label}
        <ChevronDown size={18} />
      </button>
      <div ref={body} hidden={!initial}>
        <div>{children}</div>
      </div>
    </div>
  );
}
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className={styles.facts}>
      {rows.map(([key, value]) =>
        value ? (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
function MedicineIcon({ value, size }: { value: string; size: number }) {
  if (/inject|vial|syringe/i.test(value)) return <Syringe size={size} />;
  if (/liquid|syrup|drop|solution|suspension/i.test(value))
    return <Droplets size={size} />;
  if (/tablet/i.test(value)) return <Tablets size={size} />;
  if (/heart|cardio|blood/i.test(value)) return <HeartPulse size={size} />;
  if (/herb|ayur|natural/i.test(value)) return <Leaf size={size} />;
  if (/child|baby|paed/i.test(value)) return <Baby size={size} />;
  if (/skin|vitamin/i.test(value)) return <Sun size={size} />;
  if (/eye|ophthal/i.test(value)) return <Eye size={size} />;
  if (/cream|gel|powder/i.test(value)) return <FlaskConical size={size} />;
  return <Pill size={size} />;
}
const unitNames: Record<string, [string, string, string]> = {
  TABLET: ["Tablet", "tablets", "गोलियाँ"],
  CAPSULE: ["Capsule", "capsules", "कैप्सूल"],
  BOTTLE: ["Bottle", "bottles", "बोतलें"],
  TUBE: ["Tube", "tubes", "ट्यूब"],
  VIAL: ["Vial", "vials", "वायल"],
  AMPOULE: ["Ampoule", "ampoules", "एम्प्यूल"],
  INHALER: ["Inhaler", "inhalers", "इनहेलर"],
  SACHET: ["Sachet", "sachets", "सैशे"],
  SYRINGE: ["Syringe", "syringes", "सिरिंज"],
  PIECE: ["Unit", "units", "इकाइयाँ"],
  STRIP: ["Strip", "strips", "स्ट्रिप"],
  BOX: ["Box", "boxes", "डिब्बे"],
};
function Packaging({ item: m }: { item: WebMedicine }) {
  const t = useLabels(),
    { number, hindi } = useIndia();
  const [one, many, hi] = unitNames[m.baseUnit] ?? ["Unit", "units", "इकाइयाँ"];
  const unit = hindi
    ? ((
        { TABLET: "गोली", BOTTLE: "बोतल", PIECE: "इकाई" } as Record<
          string,
          string
        >
      )[m.baseUnit] ?? hi)
    : one;
  const quantity = (n: number) =>
    number(n) + " " + (n === 1 ? unit.toLowerCase() : t(many, hi));
  const strip =
    ["TABLET", "CAPSULE"].includes(m.baseUnit) &&
    Number.isSafeInteger(m.stripSize) &&
    (m.stripSize ?? 0) > 0
      ? m.stripSize
      : null;
  const box =
    Number.isSafeInteger(m.boxSize) && (m.boxSize ?? 0) > 0 ? m.boxSize : null;
  const total =
    box && Number.isSafeInteger(box * (strip ?? 1)) ? box * (strip ?? 1) : null;
  const raw = m.packaging?.trim() ?? "";
  const known = unitNames[raw.toUpperCase()];
  const simpleStrip =
    strip && /^strip(?: of)? +([0-9]+) +(tablets?|capsules?)$/i.exec(raw);
  const pack =
    simpleStrip &&
    Number(simpleStrip[1]) === strip &&
    simpleStrip[2].toUpperCase().startsWith(m.baseUnit)
      ? t("Strip", "स्ट्रिप")
      : known
        ? raw.toUpperCase() === m.baseUnit
          ? unit
          : t(known[0], known[2])
        : raw;
  const Unit =
    m.baseUnit === "BOTTLE"
      ? Milk
      : ["VIAL", "AMPOULE", "SYRINGE"].includes(m.baseUnit)
        ? Syringe
        : Pill;
  const plural = many[0].toUpperCase() + many.slice(1);
  const strips = box
    ? number(box) + " " + t(box === 1 ? "strip" : "strips", "स्ट्रिप")
    : "";
  const fields: [typeof Pill, string, string | null][] = [
    [Package, t("Packaging type", "पैक का प्रकार"), pack],
    [
      Unit,
      t("Individual unit", "इकाई"),
      pack.toLowerCase() !== unit.toLowerCase() ? unit : null,
    ],
    [Droplets, t("Contents per unit", "प्रति इकाई मात्रा"), m.content],
    [
      Tablets,
      t(plural + " per strip", "प्रति स्ट्रिप " + hi),
      strip ? quantity(strip) : null,
    ],
    [
      Box,
      t(plural + " per box", "प्रति डिब्बा " + hi),
      total ? quantity(total) : null,
    ],
    [
      Tablets,
      t("Strips per box", "प्रति डिब्बा स्ट्रिप"),
      strip && box ? strips : null,
    ],
  ];
  if (!fields.some(([, , v]) => v)) return null;
  return (
    <section className={styles.detailSection}>
      <h4>
        <PackageOpen size={18} />
        {t("Packaging details", "पैकिंग विवरण")}
      </h4>
      <dl className={styles.packGrid}>
        {fields.map(([Icon, label, value]) =>
          value ? (
            <div key={label}>
              <dt>
                <Icon size={15} />
                {label}
              </dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {(strip || total) && (
        <div className={styles.breakdown}>
          <span>
            <Unit size={18} />
            {quantity(1)}
          </span>
          {strip && (
            <>
              <ArrowRight size={15} />
              <span>
                <Tablets size={18} />
                {t("Strip", "स्ट्रिप")} · {quantity(strip)}
              </span>
            </>
          )}
          {total && (
            <>
              <ArrowRight size={15} />
              <span>
                <Box size={18} />
                {t("Box", "डिब्बा")} · {strip ? strips + " · " : ""}
                {quantity(total)}
              </span>
            </>
          )}
        </div>
      )}
    </section>
  );
}
function Medicine({
  contact,
  item: m,
  opened,
  reveal,
  index,
  total,
}: {
  contact: ReactNode;
  item: WebMedicine;
  opened: boolean;
  reveal: (i: number | null) => void;
  index: number;
  total: number;
}) {
  const ui = useCopy(),
    india = useIndia(),
    t = useLabels();
  const row = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    offset: number;
    horizontal: boolean;
  } | null>(null);
  const strength = m.composition
    .split("\n")
    .map((v) =>
      v
        .split("|")
        .slice(1)
        .map((x) => x.trim())
        .join(" "),
    )
    .filter(Boolean)
    .join(" + ");
  useEffect(() => {
    if (!opened) return;
    const close = (e: Event) => {
      if (!row.current?.parentElement?.contains(e.target as Node)) reveal(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [opened, reveal]);
  function finish(commit: boolean) {
    const p = drag.current;
    drag.current = null;
    row.current?.style.removeProperty("transform");
    row.current?.removeAttribute("data-dragging");
    if (p?.horizontal && commit) reveal(p.offset > 54 ? index : null);
  }
  const summary = (
    <>
      <button
        type="button"
        data-liquid="subtle"
        className={styles.reveal}
        disabled={!opened}
        tabIndex={opened ? 0 : -1}
        aria-hidden={!opened}
        onClick={() => {
          row.current?.parentElement
            ?.querySelector<HTMLButtonElement>(".expand-trigger")
            ?.click();
          reveal(null);
        }}
      >
        <Maximize2 size={18} />
        {t("View details", "विवरण देखें")}
      </button>
      <div
        ref={row}
        className={styles.track}
        data-open={opened}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0 || e.clientX < 24) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            offset: opened ? 112 : 0,
            horizontal: false,
          };
        }}
        onPointerMove={(e) => {
          const p = drag.current;
          if (!p || !e.isPrimary) return;
          const dx = p.x - e.clientX,
            dy = Math.abs(e.clientY - p.y);
          if (!p.horizontal) {
            if (Math.max(Math.abs(dx), dy) < 9) return;
            if (dy * 1.3 >= Math.abs(dx)) {
              finish(false);
              return;
            }
            p.horizontal = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.dataset.dragging = "";
          }
          p.offset = Math.max(0, Math.min(112, (opened ? 112 : 0) + dx));
          e.currentTarget.style.transform = "translateX(-" + p.offset + "px)";
        }}
        onLostPointerCapture={() => finish(false)}
        onPointerCancel={() => finish(false)}
        onPointerUp={() => finish(true)}
        onPointerLeave={() => {
          if (!drag.current?.horizontal) finish(false);
        }}
      >
        <span className={styles.symbol}>
          <MedicineIcon value={m.form} size={22} />
        </span>
        <div className={styles.identity}>
          <h3>{m.name}</h3>
          <small>{[m.generic, strength].filter(Boolean).join(" · ")}</small>
        </div>
        <div className={styles.meta}>
          {ui(m.form)} · {m.category}
          <br />
          <small>{m.manufacturer}</small>
        </div>
        <span className={styles.status} data-stock={m.status}>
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
    </>
  );
  return (
    <ExpandingCard
      explicit
      summary={summary}
      className={styles.medRow}
      label={m.name}
      code={"medicine" + index}
      previous={index > 0}
      next={index + 1 < total}
    >
      <section
        className={styles.overview}
        aria-label={t("Medicine overview", "दवा का परिचय")}
      >
        <span className={styles.symbol}>
          <MedicineIcon value={m.form} size={24} />
        </span>
        <div className={styles.identity}>
          <small>{[m.category, ui(m.form)].filter(Boolean).join(" · ")}</small>
          <h3>{m.name}</h3>
          <p>
            {[m.generic !== m.name && m.generic, strength]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <span className={styles.status} data-stock={m.status}>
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
      </section>
      {m.photo && <Zoom src={m.photo} label={m.name} />}
      {(m.composition || m.manufacturer) && (
        <section className={styles.detailSection}>
          <h4>
            <FlaskConical size={18} />
            {t("Medicine information", "दवा की जानकारी")}
          </h4>
          <Facts
            rows={[
              [
                t("Composition", "संरचना"),
                m.composition.replace(/ *\| */g, " "),
              ],
              [t("Manufacturer", "निर्माता"), m.manufacturer],
            ]}
          />
        </section>
      )}
      <Packaging item={m} />
      <section className={styles.detailSection}>
        <h4>
          <CalendarDays size={18} />
          {t("Availability & contact", "उपलब्धता और संपर्क")}
        </h4>
        <Facts
          rows={[
            [
              t("Availability", "उपलब्धता"),
              ui(
                m.status
                  .replaceAll("_", " ")
                  .toLowerCase()
                  .replace(/^./, (c) => c.toUpperCase()),
              ) +
                (/^(REPORTED_|NOT_RECENTLY)/.test(m.status)
                  ? " · " + ui("Confirm directly with the pharmacy")
                  : ""),
            ],
            [
              t("Last stock update", "स्टॉक का अंतिम अपडेट"),
              m.lastUpdate ? india.date(m.lastUpdate) + " IST" : null,
            ],
          ]}
        />
        <p className={styles.note}>
          {ui(
            "Availability can change. Confirm directly with the pharmacy before visiting.",
          )}
        </p>
        {contact}
      </section>
    </ExpandingCard>
  );
}
function Catalogue({
  site: s,
  link,
  search,
  pending,
  category,
}: Pick<Props, "site" | "link" | "search" | "pending" | "category">) {
  const ui = useCopy(),
    t = useLabels(),
    { number } = useIndia(),
    result = s.medicines;
  const [opened, reveal] = useState<number | null>(null);
  const filters = ["q", "category", "form", "sort"].filter(
    (k) => search[k] && (k !== "sort" || search[k] !== "name"),
  );
  const filtered = filters.some((k) => k !== "sort");
  const categories = s.categories?.slice(0, 8) ?? [];
  const first = result ? (result.page - 1) * result.limit + 1 : 0;
  const Empty = filtered ? Search : PackageOpen;
  return (
    <>
      {!!categories.length && (
        <nav
          data-categories=""
          className={styles.chips}
          aria-label={ui("Category")}
        >
          {categories.map((c) => {
            return (
              <span
                key={c}
                data-selected={category === c}
                aria-current={category === c ? "true" : undefined}
              >
                {link(
                  "medicines",
                  <>
                    <MedicineIcon value={c} size={16} />
                    {c}
                  </>,
                  styles.chip,
                  {
                    ...search,
                    page: undefined,
                    category: category === c ? undefined : c,
                  },
                )}
              </span>
            );
          })}
        </nav>
      )}
      {!!filters.length && (
        <div className={styles.chips}>
          <small>{t("Active filters", "लागू फ़िल्टर")}</small>
          {filters.map((k) => (
            <span key={k}>
              {link(
                "medicines",
                <>
                  <span className="sr-only">{t("Remove", "हटाएँ")} </span>
                  {k === "sort"
                    ? ui(
                        search[k] === "recent"
                          ? "Latest stock updates"
                          : "Brand Z–A",
                      )
                    : search[k]}
                  <X size={15} />
                </>,
                styles.remove,
                { ...search, page: undefined, [k]: undefined },
              )}
            </span>
          ))}
        </div>
      )}
      {pending ? (
        <LoadingLayout path="medicine-rows" />
      ) : !result ? (
        <p>{ui("Medicine availability is temporarily unavailable.")}</p>
      ) : result.items.length ? (
        <>
          <div className={styles.row}>
            <div>
              <h2>{t("Medicine directory", "दवा सूची")}</h2>
              <small>
                {number(first)}–{number(first + result.items.length - 1)}{" "}
                {ui("of")} {number(result.total)}
              </small>
            </div>
          </div>
          <p className={styles.note}>
            {ui(
              "Availability can change. Confirm directly with the pharmacy before visiting.",
            )}
          </p>
          <div className={styles.rows}>
            {result.items.map((m, i) => (
              <Medicine
                contact={link(
                  "contact",
                  ui("Contact pharmacy"),
                  styles.primary,
                )}
                total={result.items.length}
                opened={opened === i}
                reveal={reveal}
                index={i}
                key={m.name + m.form + i}
                item={m}
              />
            ))}
          </div>
        </>
      ) : (
        <div className={styles.empty}>
          <span>
            <Empty size={42} />
            <Plus size={19} />
          </span>
          <h2>
            {result.page > 1
              ? t("No results on this page", "इस पृष्ठ पर कोई परिणाम नहीं")
              : filtered
                ? t("No matching medicines", "कोई मेल खाती दवा नहीं मिली")
                : t("No medicines listed yet", "अभी कोई दवा सूचीबद्ध नहीं है")}
          </h2>
          <p>
            {filtered
              ? t(
                  "Try another spelling or remove a filter.",
                  "वर्तनी बदलें या कोई फ़िल्टर हटाएँ।",
                )
              : t(
                  "Contact the pharmacy to ask about availability.",
                  "उपलब्धता के लिए फ़ार्मेसी से संपर्क करें।",
                )}
          </p>
          <div className={styles.actions}>
            {(filters.length > 0 || result.page > 1) &&
              link("medicines", ui("Clear filters"), styles.secondary)}
            {link("contact", ui("Contact pharmacy"), styles.primary)}
          </div>
        </div>
      )}
    </>
  );
}
function CopyNumber({ value }: { value: string }) {
  const t = useLabels(),
    [state, set] = useState("");
  return (
    <div className={styles.serial}>
      <strong dir="auto">{value}</strong>
      <CopyButton
        plain
        aria-label={t("Copy licence number", "लाइसेंस नंबर कॉपी करें")}
        value={value}
        onCopied={() => set(t("Copied", "कॉपी हुआ"))}
        onFailure={() =>
          set(t("Select the number to copy it.", "कॉपी करने के लिए नंबर चुनें।"))
        }
      >
        <Copy size={17} />
      </CopyButton>
      <small role="status">{state}</small>
    </div>
  );
}
function Credential({ record: r, team }: { record: WebRecord; team: boolean }) {
  const ui = useCopy(),
    { day } = useIndia(),
    t = useLabels();
  const due =
    r.validity === "RENEWAL"
      ? t("Renewal due", "नवीनीकरण तिथि")
      : r.validity === "EXPIRY"
        ? t("Expires", "समाप्ति तिथि")
        : ui("Validity");
  const issued = day(r.issued),
    end = day(r.due);

  const facts: [string, ReactNode][] = [
    [ui("Authority"), r.authority],
    [t("State", "राज्य"), r.state],
    [ui("Issued"), issued],
    [
      due,
      end ||
        (r.validity === "NONE"
          ? t("No date specified", "तिथि दर्ज नहीं")
          : t("Unknown", "अज्ञात")),
    ],
  ];
  if (team)
    return (
      <article className={styles.person}>
        <div className={styles.portrait}>
          {r.photo ? (
            <Zoom src={r.photo} label={r.name || ui("Pharmacists")} />
          ) : (
            <DirectoryVisual page="pharmacist" />
          )}
        </div>
        <div className={styles.bio}>
          {r.primary && <small>{ui("Primary pharmacist")}</small>}
          <h3>{r.name}</h3>
          {r.designation && <p>{r.designation}</p>}
          {r.qualification && (
            <span className={styles.qualification}>
              <GraduationCap size={19} />
              {r.qualification}
            </span>
          )}
          {r.number && (
            <p className={styles.reg}>
              <IdCard size={18} />
              {ui("Registration")} · {r.number}
            </p>
          )}
          {r.intro && <p className="whitespace-pre-line">{r.intro}</p>}
          <Details label={t("Registration details", "पंजीकरण विवरण")}>
            <Facts rows={facts} />
          </Details>
        </div>
      </article>
    );
  return (
    <article className={styles.licence}>
      <div className={styles.row}>
        <span className={styles.symbol}>
          <Shield />
        </span>
        {r.status && (
          <span className={styles.status}>
            {ui("Recorded status")} · {ui(r.status)}
          </span>
        )}
      </div>
      <div className={styles.document}>
        {r.photo ? (
          <Zoom src={r.photo} label={r.category || ui("Drug licences")} />
        ) : (
          <DirectoryVisual page="licence" />
        )}
      </div>
      <h3>{r.category || ui("Drug licences")}</h3>
      {r.holder && (
        <p>
          {t("Licence holder", "लाइसेंस धारक")} · {r.holder}
        </p>
      )}
      {r.number && (
        <>
          <small>{ui("Licence number")}</small>
          <CopyNumber value={r.number} />
        </>
      )}
      <Facts rows={facts.slice(0, 2)} />
      {(issued || end) && (
        <div className={styles.timeline}>
          {issued && (
            <div>
              <CalendarDays size={17} />
              <small>{ui("Issued")}</small>
              <strong>{issued}</strong>
            </div>
          )}
          {end && (
            <div>
              <CalendarDays size={17} />
              <small>{due}</small>
              <strong>{end}</strong>
            </div>
          )}
        </div>
      )}
      <Details label={t("Validity details", "वैधता विवरण")}>
        <Facts
          rows={[
            [
              ui("Validity"),
              r.validity === "RENEWAL"
                ? t("Renewal", "नवीनीकरण")
                : r.validity === "EXPIRY"
                  ? t("Expiry", "समाप्ति")
                  : r.validity === "NONE"
                    ? t("No date specified", "तिथि दर्ज नहीं")
                    : t("Unknown", "अज्ञात"),
            ],
            ...facts.slice(2),
          ]}
        />
      </Details>
    </article>
  );
}
export function DirectoryPage({
  page,
  pending,
  category,
  site: s,
  link,
  image,
  finder,
  search,
  pagination,
  disclaimer,
  children,
}: Props) {
  const ui = useCopy(),
    t = useLabels(),
    root = useRef<HTMLDivElement>(null);
  const meds = page === "medicines",
    team = page === "pharmacist";
  const records = s.records?.items ?? [];
  const Icon = meds ? Pill : team ? Stethoscope : BookOpen;
  const title = meds
    ? ui("Medicines")
    : team
      ? t("Meet our pharmacists", "हमारे फ़ार्मासिस्ट से मिलें")
      : ui("Drug licences");
  const description = meds
    ? t(
        "Search by brand, generic name or composition.",
        "ब्रांड, जेनेरिक नाम या संरचना से खोजें।",
      )
    : team
      ? t(
          "Get to know the pharmacy team and explore their qualifications and registration details.",
          "फ़ार्मेसी टीम की योग्यता और पंजीकरण की जानकारी देखें।",
        )
      : t(
          "View licence numbers, issuing authorities and key dates shared by the pharmacy.",
          "फ़ार्मेसी द्वारा साझा किए गए लाइसेंस नंबर, जारीकर्ता और महत्वपूर्ण तिथियाँ देखें।",
        );
  useEntrance(() => {
    const el = root.current;
    if (!el) return;
    const hero = el.querySelector("[data-art]"),
      plus = el.querySelector("[data-plus]");
    if (hero)
      gsap.from(hero, {
        opacity: 0.35,
        x: 15,
        duration: 0.8,
        ease: "power3.out",
        clearProps: "opacity,transform",
      });
    if (plus)
      gsap.to(plus, {
        y: -7,
        rotation: 10,
        duration: 3.8,
        yoyo: true,
        repeat: -1,
        ease: "sine.inOut",
      });
    gsap.from(el.querySelectorAll("[data-caption]"), {
      y: 14,
      opacity: 0.3,
      stagger: 0.075,
      duration: 0.55,
      ease: "power2.out",
      clearProps: "opacity,transform",
    });
    const searchBar = el.querySelector("form > div:first-child");
    const filters = el.querySelectorAll("form select, [data-selected]");
    if (filters.length)
      gsap.from(filters, {
        y: 6,
        opacity: 0.6,
        duration: 0.32,
        stagger: 0.035,
        clearProps: "opacity,transform",
      });
    if (!searchBar) return;
    const lift = gsap.to(searchBar, {
      y: -2,
      paused: true,
      duration: 0.2,
      ease: "power2.out",
    });
    const focus = () => {
      lift.play();
    };
    const blur = () => {
      lift.reverse();
    };
    searchBar.addEventListener("focusin", focus);
    searchBar.addEventListener("focusout", blur);
    return () => {
      searchBar.removeEventListener("focusin", focus);
      searchBar.removeEventListener("focusout", blur);
    };
  });
  return (
    <div ref={root} className={styles.directory} data-kind={page}>
      <section className={styles.hero}>
        <div className={styles.copy}>
          <nav aria-label={ui("Breadcrumb")} data-caption="">
            {link("home", ui("Home"), styles.home)}
            <ChevronRight size={15} />
            <span aria-current="page">{ui(pages[page])}</span>
          </nav>
          <h1 data-caption="">{title}</h1>
          <p data-caption="">{description}</p>
          {meds ? (
            finder
          ) : (
            <div className={styles.actions} data-caption="">
              {link(
                "contact",
                <>
                  <MessageCircle size={17} />
                  {ui("Contact pharmacy")}
                </>,
                styles.primary,
              )}
              {link(
                team ? "licence" : "pharmacist",
                <>
                  {ui(pages[team ? "licence" : "pharmacist"])}
                  <ArrowRight size={16} />
                </>,
                styles.secondary,
              )}
            </div>
          )}
        </div>
        <div className={styles.frame} data-art="">
          <DirectoryVisual key={page} page={page} approved={image} hero />
        </div>
      </section>
      {meds ? (
        <Catalogue {...{ site: s, link, search, pending, category }} />
      ) : (
        <>
          <h2>
            {team
              ? t("Our team", "हमारी टीम")
              : t("Licence records", "लाइसेंस रिकॉर्ड")}
          </h2>
          {records.length ? (
            <div className={styles.records} data-single={records.length === 1}>
              {records.map((r, i) => (
                <Credential
                  key={(r.number || r.name || "") + i}
                  record={r}
                  team={team}
                />
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <span>
                <Icon size={42} />
                <Plus size={18} />
              </span>
              <p>
                {ui(
                  "No public records to display. Contact the pharmacy for information.",
                )}
              </p>
              {link("contact", ui("Contact pharmacy"), styles.primary)}
            </div>
          )}
          <aside className={styles.notice}>
            <Info size={20} />
            {disclaimer}
          </aside>
        </>
      )}
      {pagination && <div className={styles.pager}>{pagination}</div>}
      <section className={styles.help} data-entry="">
        <div>
          <h2>{t("Need assistance?", "सहायता चाहिए?")}</h2>
          <p>
            {t("Speak directly with", "सीधे संपर्क करें")} {s.name}
          </p>
        </div>
        <div className={styles.actions}>
          {s.phone && (
            <a
              className={styles.primary}
              href={"tel:" + s.phone.replace(/[^+0-9]/g, "")}
            >
              <Phone size={17} />
              {t("Call pharmacy", "कॉल करें")}
            </a>
          )}
          {s.address && (
            <a
              data-liquid="full"
              className={styles.secondary + " wave-outline"}
              href={
                "https://www.google.com/maps/dir/?api=1&destination=" +
                encodeURIComponent(s.address)
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              <MapPin size={17} />
              {t("Get directions", "रास्ता देखें")}
            </a>
          )}
          {link(
            "contact",
            <>
              {ui("Contact pharmacy")}
              <ArrowRight size={16} />
            </>,
            styles.secondary,
          )}
        </div>
      </section>
      <h2>{t("Explore the pharmacy", "फ़ार्मेसी की अन्य जानकारी")}</h2>
      {children}
    </div>
  );
}

export function Professionals({
  site,
  link,
  disclaimer,
}: Pick<Props, "site" | "link" | "disclaimer">) {
  const t = useLabels(),
    ui = useCopy(),
    { number } = useIndia();
  return (
    <section className={styles.directory} id="credentials">
      <h2>{t("Licences & Pharmacy Professionals", "लाइसेंस और फ़ार्मेसी पेशेवर")}</h2>
      <div className={styles.collections}>
        {(["licence", "pharmacist"] as const).map((group) => {
          const team = group === "pharmacist",
            result = team ? site.professionals : site.records,
            items = result?.items ?? [];
          const title = ui(pages[group]),
            action = team
              ? t("Meet our team", "हमारी टीम से मिलें")
              : t("View licences", "लाइसेंस देखें");
          const cover = items.find((r) => r.photo);
          return (
            <ExpandingCard
              group
              key={group}
              code={group}
              label={title}
              className={styles.collection}
              actionLabel={action}
              summary={
                <>
                  <div
                    className={styles.cover}
                    data-custom={!!(cover?.small || cover?.photo)}
                  >
                    <DirectoryVisual
                      page={group}
                      approved={cover?.small ?? cover?.photo}
                    />
                  </div>
                  <div className={styles.blurb}>
                    <h3>
                      {title} <span>{number(result?.total ?? 0)}</span>
                    </h3>
                    <p>
                      {team
                        ? t(
                            "Meet the team and review qualifications and registration details.",
                            "टीम की योग्यता और पंजीकरण विवरण देखें।",
                          )
                        : t(
                            "Review licence numbers, issuing authorities and validity dates.",
                            "लाइसेंस नंबर, जारीकर्ता और वैधता तिथियाँ देखें।",
                          )}
                    </p>
                  </div>
                </>
              }
            >
              <h2>
                {title} · {number(result?.total ?? 0)}
              </h2>
              {items.map((r, i) => (
                <Credential record={r} team={team} key={r.number + i} />
              ))}
              {!items.length && (
                <p>
                  {ui(
                    "No public records to display. Contact the pharmacy for information.",
                  )}
                </p>
              )}
              {result && result.total > result.limit && (
                <nav className={styles.row} aria-label={ui("Result pages")}>
                  {result.page > 1 &&
                    link("about", ui("Previous"), styles.secondary, {
                      group,
                      page: String(result.page - 1),
                    })}
                  <span>
                    {number(result.page)} /{" "}
                    {number(Math.ceil(result.total / result.limit))}
                  </span>
                  {result.page * result.limit < result.total &&
                    link("about", ui("Next"), styles.secondary, {
                      group,
                      page: String(result.page + 1),
                    })}
                </nav>
              )}
              <small>{disclaimer}</small>
            </ExpandingCard>
          );
        })}
      </div>
    </section>
  );
}
