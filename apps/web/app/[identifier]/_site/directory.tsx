"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  FlaskConical,
  GraduationCap,
  IdCard,
  Info,
  LayoutGrid,
  List,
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
  page: Page;
  site: PharmacySite;
  image: string;
  link: Linker;
  search: Query;
  finder: ReactNode;
  pagination: ReactNode;
  disclaimer: string;
  defaultView?: "grid" | "list";
  children: ReactNode;
};
function useLabels() {
  const { hindi } = useIndia();
  return (en: string, hi: string) => (hindi ? hi : en);
}
function Details({ label, children }: { label: string; children: ReactNode }) {
  const [open, set] = useState(false);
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
      <div ref={body} hidden>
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
function icon(value: string) {
  if (/inject|vial|syringe/i.test(value)) return Syringe;
  if (/liquid|syrup|drop|solution|suspension/i.test(value)) return Droplets;
  if (/tablet/i.test(value)) return Tablets;
  if (/heart|cardio|blood/i.test(value)) return HeartPulse;
  if (/herb|ayur|natural/i.test(value)) return Leaf;
  if (/child|baby|paed/i.test(value)) return Baby;
  if (/skin|vitamin/i.test(value)) return Sun;
  if (/eye|ophthal/i.test(value)) return Eye;
  if (/cream|gel|powder/i.test(value)) return FlaskConical;
  return Pill;
}
function Medicine({ item: m }: { item: WebMedicine }) {
  const Icon = icon(m.form),
    ui = useCopy(),
    india = useIndia(),
    t = useLabels();
  return (
    <article className={styles.drug} data-entry="">
      <div className={styles.row}>
        <span className={styles.symbol}>
          <Icon size={24} />
        </span>
        <span className={styles.status} data-stock={m.status}>
          {ui(m.status.replaceAll("_", " "))}
        </span>
      </div>
      <div className={styles.identity}>
        <small>{[m.category, m.form].filter(Boolean).join(" · ")}</small>
        <h3>{m.name}</h3>
        {m.generic && m.generic !== m.name && <p>{m.generic}</p>}
      </div>
      <div className={styles.formula}>
        <small>{t("Composition", "संरचना")}</small>
        <p>{m.composition.replace(/ *\| */g, " ")}</p>
        {m.manufacturer && (
          <p>
            {t("Manufacturer", "निर्माता")} · {m.manufacturer}
          </p>
        )}
      </div>
      <Details label={t("Pack & availability details", "पैक और उपलब्धता विवरण")}>
        <Facts
          rows={[
            [
              t("Pack", "पैक"),
              [
                m.packaging,
                m.baseUnit,
                m.content,
                m.stripSize && m.stripSize + ui(" per strip"),
                m.boxSize && m.boxSize * (m.stripSize ?? 1) + ui(" per box"),
              ]
                .filter(Boolean)
                .join(" · "),
            ],
            [
              t("Last stock update", "अंतिम स्टॉक अपडेट"),
              m.lastUpdate
                ? india.date(m.lastUpdate) + " IST"
                : ui("Not recorded"),
            ],
          ]}
        />
      </Details>
    </article>
  );
}
function Catalogue({
  site: s,
  link,
  search,
  defaultView = "grid",
}: Pick<Props, "site" | "link" | "search" | "defaultView">) {
  const ui = useCopy(),
    t = useLabels(),
    { number } = useIndia(),
    result = s.medicines;
  const [view, choose] = useState<"grid" | "list">();
  const list = (view ?? defaultView) === "list";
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
        <nav className={styles.chips} aria-label={ui("Category")}>
          {categories.map((c) => {
            const Icon = icon(c);
            return (
              <span key={c} data-selected={search.category === c}>
                {link(
                  "medicines",
                  <>
                    <Icon size={16} />
                    {c}
                  </>,
                  styles.chip,
                  {
                    ...search,
                    page: undefined,
                    category: search.category === c ? undefined : c,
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
      {!result ? (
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
            <div className={styles.switcher}>
              {[LayoutGrid, List].map((Icon, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={
                    i ? t("List view", "सूची दृश्य") : t("Grid view", "ग्रिड दृश्य")
                  }
                  aria-pressed={list === !!i}
                  onClick={() => choose(i ? "list" : "grid")}
                >
                  <Icon size={19} />
                </button>
              ))}
            </div>
          </div>
          <p className={styles.note}>
            {ui(
              "Availability can change. Confirm directly with the pharmacy before visiting.",
            )}
          </p>
          <div className={styles.drugs} data-list={list}>
            {result.items.map((m, i) => (
              <Medicine key={m.name + m.form + i} item={m} />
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
      <button
        type="button"
        aria-label={t("Copy licence number", "लाइसेंस नंबर कॉपी करें")}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set(t("Copied", "कॉपी हुआ"));
          } catch {
            set(t("Select the number to copy it.", "कॉपी करने के लिए नंबर चुनें।"));
          }
        }}
      >
        {state === t("Copied", "कॉपी हुआ") ? (
          <Check size={17} />
        ) : (
          <Copy size={17} />
        )}
      </button>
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
  const initials = (r.name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join("")
    .toUpperCase();
  const [failed, fail] = useState(false);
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
      <article className={styles.person} data-entry="">
        <div className={styles.portrait}>
          {r.photo && !failed ? (
            <Image
              src={r.photo}
              alt={r.name ?? ""}
              width={160}
              height={160}
              onError={() => fail(true)}
            />
          ) : (
            <span aria-hidden="true">{initials || <Stethoscope />}</span>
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
          <Details label={t("Registration details", "पंजीकरण विवरण")}>
            <Facts rows={facts} />
          </Details>
        </div>
      </article>
    );
  return (
    <article className={styles.licence} data-entry="">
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
      <h3>{r.category || ui("Drug licences")}</h3>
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
  site: s,
  link,
  image,
  finder,
  search,
  defaultView,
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
  const [loading, wait] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const reset = () => wait(false);
    window.addEventListener("pageshow", reset);
    const timer = setTimeout(reset, 12000);
    return () => {
      window.removeEventListener("pageshow", reset);
      clearTimeout(timer);
    };
  }, [loading]);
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
    el.querySelectorAll("[data-entry]").forEach((entry, i) =>
      gsap.from(entry, {
        opacity: 0.55,
        y: 14,
        duration: 0.45,
        delay: (i % 3) * 0.055,
        clearProps: "opacity,transform",
        scrollTrigger: { trigger: entry, start: "top 98%", once: true },
      }),
    );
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
    <div
      ref={root}
      className={styles.directory}
      data-kind={page}
      onSubmit={(e) => {
        if (meds && !e.defaultPrevented) wait(true);
      }}
    >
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
        <div className={styles.art} data-art="" aria-hidden="true">
          <Image
            fill
            src={image}
            alt=""
            loading="eager"
            sizes="(max-width: 680px) 45vw, (max-width: 1280px) 44vw, 550px"
          />
          <Plus data-plus="" strokeWidth={4} />
          <Icon strokeWidth={1.6} />
        </div>
      </section>
      {meds ? (
        loading ? (
          <div className={styles.skeleton} role="status">
            <span className="sr-only">
              {t("Searching medicines", "खोज जारी है")}
            </span>
            <i />
            <i />
            <i />
          </div>
        ) : (
          <Catalogue {...{ site: s, link, search, defaultView }} />
        )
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
              className={styles.secondary}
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
