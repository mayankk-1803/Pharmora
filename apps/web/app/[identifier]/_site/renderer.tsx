"use client";
import { useCopy } from "@/i18n/copy";

import { useIndia } from "@/i18n/copy";
import { Language } from "@/i18n/language";
import { gsap } from "gsap";
import { RevealText, useEntrance, useScene } from "../../motion";
import { Suggestions } from "./suggestions";
import Image from "next/image";
import type { Draft, Block } from "../../../../../packages/types/studio";
import { Fragment, useRef, type CSSProperties, type ReactNode } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  Menu,
  X,
  Search as Magnifier,
  ArrowRight,
  Moon,
  Sun,
  Phone,
  MapPin,
  MessageCircle,
} from "lucide-react";
import { DirectoryPage } from "./directory";
import { useTheme } from "@pharmora/ui";
import type { PharmacySite, SitePage } from "@pharmora/types";
import { sitePath, pages, keys, query, type Search } from "./routes";
import {
  Section,
  Portrait,
  HoursPanel,
  Contact,
  About,
  Featured,
  Amenities,
  Credential,
  action,
  quiet,
} from "./components";
import { Storefront, useHeaderFit } from "./storefront";
import styles from "./website.module.css";
export type Navigate = (page: SitePage, search: Search) => void;
const directories = [
  ["medicines", "/medicine.png", 983, 864],
  ["licence", "/druglicense.png", 1152, 864],
  ["pharmacist", "/pharmacist.png", 864, 977],
] as const;

function DirectoryCards({
  link,
  omit,
}: {
  omit?: SitePage;
  link: (page: SitePage, label: ReactNode, css: string) => ReactNode;
}) {
  const ui = useCopy();
  const { hindi } = useIndia();
  const nav = useRef<HTMLElement>(null);
  useEntrance(() => {
    const el = nav.current;
    if (!el) return;
    gsap.from(el.children, {
      y: 18,
      opacity: 0.45,
      duration: 0.55,
      stagger: 0.08,
      ease: "power3.out",
      clearProps: "transform,opacity",
      scrollTrigger: { trigger: el, start: "top 96%", once: true },
    });
  });
  return (
    <nav
      ref={nav}
      className={styles.directories}
      data-related={omit || undefined}
      aria-label={hindi ? "फ़ार्मेसी निर्देशिका" : "Pharmacy directory"}
    >
      {directories
        .filter(([k]) => k !== omit)
        .map(([page, src, width, height]) => (
          <div key={page}>
            {link(
              page,
              <>
                <span className={styles.directoryPhoto}>
                  <Image
                    src={src}
                    alt=""
                    width={width}
                    height={height}
                    sizes="(max-width: 1280px) 32vw, 392px"
                  />
                </span>
                <span className={styles.directoryTitle}>
                  {ui(pages[page])}
                  <ArrowRight size={20} aria-hidden="true" />
                </span>
              </>,
              styles.directoryCard,
            )}
          </div>
        ))}
    </nav>
  );
}
const field =
  "min-w-0 w-full min-h-11 rounded-xl border bg-card px-3 py-2 text-base text-foreground";
const disclaimer =
  "Details supplied by the pharmacy owner. Pharmora has not independently verified these records.";
const defaultOrder: Block[] = [
  "medicines",
  "amenities",
  "credentials",
  "visit",
];
const font = (name: string) =>
  name === "Georgia"
    ? "Georgia,serif"
    : name === "Arial"
      ? "Arial,sans-serif"
      : name === "Inter"
        ? '"Inter Variable",sans-serif'
        : '"Plus Jakarta Sans Variable",sans-serif';
import { ink } from "./colors";
export function Renderer({
  site: original,
  draft,
  page,
  search,
  navigate,
}: {
  site: PharmacySite;
  draft?: Draft;
  page: SitePage;
  search: Search;
  navigate?: Navigate;
}) {
  const ui = useCopy();

  const { hindi } = useIndia();
  const s = hindi
    ? {
        ...original,
        description: original.descriptionHi?.trim() || original.description,
        services: original.services.map(
          (v, i) => original.servicesHi?.[i]?.trim() || v,
        ),
        facilities: original.facilities.map(
          (v, i) => original.facilitiesHi?.[i]?.trim() || v,
        ),
      }
    : original;
  const source = draft?.design;
  const d =
    hindi && source
      ? {
          ...source,
          heading: source.headingHi?.trim() || source.heading,
          description: source.descriptionHi?.trim() || source.description,
          footerNote: source.footerNoteHi?.trim() || source.footerNote,
        }
      : source;
  const root = useRef<HTMLDivElement>(null);
  useScene(root);
  useHeaderFit(root);
  const menu = useRef<HTMLDialogElement>(null);
  const { setTheme, resolvedTheme } = useTheme();
  const home = page === "home";
  const directory = directories.find(([key]) => key === page);
  function link(
    to: SitePage,
    label: ReactNode,
    css = quiet,
    params: Search = {},
  ) {
    const qs = query(to, params);
    const href = sitePath(s.slug, to) + (qs ? "?" + qs : "");
    return navigate ? (
      <button
        type="button"
        className={css}
        onClick={() => {
          menu.current?.close();
          navigate(to, params);
        }}
      >
        {typeof label === "string" ? ui(label) : label}
      </button>
    ) : (
      <a className={css} href={href}>
        {typeof label === "string" ? ui(label) : label}
      </a>
    );
  }
  const navigation = keys.map((k) => (
    <span key={k} aria-current={page === k ? "page" : undefined}>
      {link(
        k,
        ui(pages[k]),
        "block rounded-xl text-left text-sm py-3 px-3 hover:bg-muted " +
          (page === k ? "bg-muted font-bold" : "font-medium"),
      )}
    </span>
  ));
  const settings = {
    "--brand": s.theme.primary,
    ...(directory && { "--hero-ink": ink(s.theme.primary) }),
    "--primary": s.theme.action,
    "--accent": s.theme.accent,
    "--paper": s.theme.background,
    "--ink": s.theme.text,
    "--radius": s.theme.radius + "px",
    ...(d && {
      "--brand": d.primary,
      "--primary": d.secondary,
      "--accent": d.accent,
      "--paper": d.background,
      "--ink": ink(d.background),
      "--radius": d.radius + "px",
      "--hero-ink": ink(d.primary),
      "--button-ink": ink(d.secondary),
      "--heading": font(d.headingFont),
      "--copy": font(d.bodyFont),
      "--title-size": d.headingSize + "px",
      "--copy-size": d.bodySize + "px",
      "--section-gap": d.spacing + "px",
    }),
  } as CSSProperties;
  function finder(advanced = false) {
    return (
      <form
        key={JSON.stringify(search)}
        method="get"
        action={navigate ? undefined : sitePath(s.slug, "medicines")}
        onSubmit={(e) => {
          if (navigate) {
            e.preventDefault();
            const params: Search = {};
            new FormData(e.currentTarget).forEach((v, k) => {
              if (typeof v === "string" && v) params[k] = v;
            });
            navigate("medicines", params);
          }
        }}
        className="grid min-w-0 grid-cols-1 gap-3 text-foreground"
      >
        <div className="flex flex-col @lg:flex-row gap-2">
          <Suggestions
            directory={advanced}
            site={s}
            preview={!!navigate}
            field={field}
            search={search}
          />
          <button className={action + " shrink-0 whitespace-nowrap"}>
            <Magnifier size={17} />
            {ui("Search")}
          </button>
        </div>
        {advanced && (
          <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-4">
            {(["category", "form"] as const).map((k) => (
              <select
                className={field}
                key={k}
                name={k}
                aria-label={k === "form" ? ui("Dosage form") : ui("Category")}
                defaultValue={search[k] || ""}
                onChange={(e) => e.currentTarget.form?.requestSubmit()}
              >
                <option value="">
                  {k === "form" ? ui("All forms") : ui("All categories")}
                </option>
                {Array.from(
                  new Set([
                    ...(k === "form" ? (s.forms ?? []) : (s.categories ?? [])),
                    search[k],
                  ]),
                ).map((v) => v && <option key={v}>{v}</option>)}
              </select>
            ))}
            <select
              aria-label={ui("Sort medicines")}
              className={field}
              name="sort"
              defaultValue={search.sort || "name"}
              onChange={(e) => e.currentTarget.form?.requestSubmit()}
            >
              <option value="name">{ui("Brand A–Z")}</option>
              <option value="brand-desc">{ui("Brand Z–A")}</option>
              <option value="recent">{ui("Latest stock updates")}</option>
            </select>
            {link("medicines", ui("Clear filters"))}
          </div>
        )}
      </form>
    );
  }
  const result = page === "medicines" ? s.medicines : s.records;
  const pagination = result &&
    (result.page > 1 || result.total > result.limit) && (
      <nav
        aria-label={ui("Result pages")}
        className="flex items-center flex-wrap justify-center gap-3"
      >
        {result.page > 1 &&
          link(page, ui("Previous"), quiet, {
            ...search,
            page: String(result.page - 1),
          })}
        <span aria-current="page">
          {ui("Page")} {result.page} {ui("of")}{" "}
          {Math.max(1, Math.ceil(result.total / result.limit))}
        </span>
        {result.page * result.limit < result.total &&
          link(page, ui("Next"), quiet, {
            ...search,
            page: String(result.page + 1),
          })}
      </nav>
    );
  const visit = (
    <div
      data-visit=""
      className={home ? "grid gap-5" : "grid gap-5 @3xl:grid-cols-2"}
    >
      <Contact site={s} />
      {!home && <HoursPanel hours={s.hours} />}
    </div>
  );
  const blocks = {
    medicines: d?.showMedicines !== false && !!s.medicines?.items.length && (
      <Section
        title={ui("Available medicines")}
        link={link("medicines", hindi ? "सभी दवाएँ देखें" : "View all medicines")}
      >
        <Featured items={s.medicines.items} />
      </Section>
    ),
    amenities: d?.showAmenities !== false && <Amenities site={s} />,
    credentials: (s.primary || !!s.records?.items.length) && (
      <div data-credentials="" className="grid gap-6 @3xl:grid-cols-2">
        {s.primary && (
          <Section
            title={hindi ? "हमारे फ़ार्मासिस्ट" : "Meet our pharmacist"}
            link={link("pharmacist", ui("View team"))}
          >
            <Credential record={s.primary} />
            <small className="text-secondary">{ui(disclaimer)}</small>
          </Section>
        )}
        {!!s.records?.items.length && (
          <Section
            title={ui("Drug licences")}
            link={link("licence", ui("View licences"))}
          >
            {s.records.items.map((r, i) => (
              <Credential record={r} key={i} />
            ))}
            <small className="text-secondary">{ui(disclaimer)}</small>
          </Section>
        )}
      </div>
    ),
    visit,
  };
  const identity = (
    <>
      <Portrait src={draft?.images.logo ?? s.logo} />
      <span className="leading-tight font-bold text-base">{s.name}</span>
    </>
  );
  const type = s.type === "HOSPITAL" ? "Hospital pharmacy" : "Retail pharmacy";
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={styles.site + " @container wrap-anywhere min-w-0 text-base"}
        ref={root}
        data-site=""
        data-page={page}
        data-preset={d?.preset}
        data-public={!navigate || undefined}
        data-studio={d ? "yes" : undefined}
        data-layout={d?.layout}
        data-directory={d?.directory}
        data-footer={d?.footer}
        data-header={d?.header}
        data-align={d?.alignment}
        style={settings}
      >
        <header
          className={
            "bg-card border-b " +
            (d?.sticky !== false ? "sticky top-0 z-10" : "")
          }
        >
          <div
            data-topbar=""
            className="mx-auto max-w-7xl p-4 @2xl:px-8 flex items-center gap-2"
          >
            {link(
              "home",
              identity,
              "flex min-w-0 items-center gap-3 mr-auto text-left",
            )}
            <nav aria-label={ui("Pharmacy website")} data-links="">
              {navigation}
            </nav>
            <Language compact />
            <button
              className="p-3 rounded-xl hover:bg-muted"
              data-theme-toggle=""
              aria-label={ui("Switch colour theme")}
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              <Moon size={18} className="dark:hidden" />
              <Sun size={18} className="hidden dark:block" />
            </button>
            <button
              data-menu=""
              className="p-2.5"
              aria-label={ui("Open website menu")}
              onClick={() => menu.current?.showModal()}
            >
              <Menu />
            </button>
            <dialog
              ref={menu}
              aria-label={ui("Website menu")}
              className="ml-auto h-dvh max-h-none w-80 max-w-[90vw] bg-card text-foreground p-5 backdrop:bg-slate-950/50"
            >
              <button
                className="block ml-auto p-3"
                aria-label={ui("Close website menu")}
                onClick={() => menu.current?.close()}
              >
                <X />
              </button>
              <div className="flex gap-3 items-center my-6">{identity}</div>
              <nav className="grid gap-2">{navigation}</nav>
            </dialog>
          </div>
        </header>
        <motion.div
          initial={{ y: 12, opacity: 0.7 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.18 }}
          className="max-w-7xl mx-auto grid gap-8 @2xl:gap-12 py-6 px-4 @2xl:px-8 @2xl:py-10"
        >
          {directory ? (
            <DirectoryPage
              key={page}
              page={directory[0]}
              image={directory[1]}
              site={s}
              link={link}
              search={search}
              finder={page === "medicines" ? finder(true) : null}
              pagination={pagination}
              disclaimer={ui(disclaimer)}
              defaultView={d?.directory}
            >
              <DirectoryCards link={link} omit={page} />
            </DirectoryPage>
          ) : (
            <section
              data-hero=""
              className={
                styles.hero +
                " p-6 @2xl:p-10 @5xl:p-14 rounded-[var(--radius)] text-white grid gap-7 items-center " +
                (home ? "@4xl:grid-cols-[1.15fr_1fr]" : "")
              }
            >
              <div className="grid min-w-0 justify-items-start gap-4">
                {home && (
                  <div data-brandline="">
                    {(draft?.images.logo || s.logo) && (
                      <Portrait src={draft?.images.logo || s.logo} />
                    )}
                    <span>
                      {ui(type)}
                      {s.year && ui(" · Established ") + s.year}
                    </span>
                  </div>
                )}
                {!home && (
                  <span className="rounded-full py-1.5 px-3 bg-white/15 text-sm font-semibold">
                    {ui(type)}
                  </span>
                )}
                <h1 className="font-bold text-3xl @2xl:text-5xl leading-tight tracking-tight">
                  {navigate && home ? (
                    <span data-live-title="">{d?.heading || s.name}</span>
                  ) : (
                    <RevealText>
                      {home ? d?.heading || s.name : ui(pages[page])}
                    </RevealText>
                  )}
                </h1>
                {((!home && page !== "about" && page !== "contact") ||
                  (home && d?.heading && d.heading !== s.name)) && (
                  <p data-pharmacy-name="">{s.name}</p>
                )}
                {home && (d?.description || s.description) && (
                  <p className="text-blue-50 leading-relaxed whitespace-pre-line">
                    {d?.description || s.description}
                  </p>
                )}
                {page !== "about" && page !== "contact" && s.address && (
                  <p className="flex items-start gap-2 text-sm text-blue-50">
                    <MapPin size={17} className="shrink-0" />
                    {s.address}
                  </p>
                )}
                {home && (
                  <>
                    <HoursPanel summary hours={s.hours} />
                    <div
                      data-actions=""
                      className="flex gap-3 items-center flex-wrap"
                    >
                      {s.phone && (
                        <a href={"tel:" + s.phone.replace(/[^+0-9]/g, "")}>
                          <Phone size={17} />
                          {hindi ? "फ़ोन करें" : "Call pharmacy"}
                        </a>
                      )}
                      {s.address && (
                        <a
                          rel="noreferrer"
                          target="_blank"
                          href={
                            "https://www.google.com/maps/dir/?api=1&destination=" +
                            encodeURIComponent(s.address)
                          }
                        >
                          <MapPin size={17} />
                          {ui("Get directions")}
                        </a>
                      )}
                      {s.whatsapp && (
                        <a
                          href={"https://wa.me/" + s.whatsapp}
                          rel="noreferrer"
                          target="_blank"
                        >
                          <MessageCircle size={17} />
                          WhatsApp
                        </a>
                      )}
                      {!s.phone &&
                        !s.address &&
                        link(
                          "contact",
                          <>
                            {ui("Contact & hours")} <ArrowRight size={16} />
                          </>,
                          "",
                        )}
                    </div>
                  </>
                )}
              </div>
              {home && (
                <>
                  <div data-visual="">
                    <div data-photo="" aria-hidden="true">
                      {draft?.images.heroImage ? (
                        <Image
                          priority={!navigate}
                          unoptimized
                          width={840}
                          height={600}
                          alt=""
                          src={draft.images.heroImage}
                        />
                      ) : (
                        <Storefront />
                      )}
                    </div>
                    <div data-week="">
                      <HoursPanel hours={s.hours} expanded />
                    </div>
                  </div>
                  <div data-finder="">
                    <h2>{ui("Find a medicine")}</h2>
                    {finder()}
                    {d?.showMedicines !== false &&
                      !!s.medicines?.items.length && (
                        <nav data-shortcuts="" aria-label={ui("Category")}>
                          {Array.from(
                            new Set(
                              s.medicines.items
                                .map((m) => m.category)
                                .filter(Boolean),
                            ),
                          ).map((category) => (
                            <Fragment key={category}>
                              {link("medicines", <span>{category}</span>, "", {
                                category,
                              })}
                            </Fragment>
                          ))}
                          {link("medicines", ui("Browse directory"), "")}
                        </nav>
                      )}
                  </div>
                </>
              )}
            </section>
          )}
          {home && (
            <>
              <DirectoryCards link={link} />
              {(s.hospital ||
                s.department ||
                s.unitLocation ||
                (s.description &&
                  d?.description &&
                  s.description !== d.description)) && (
                <div data-intro="">
                  <h2>
                    {ui("About")} {s.name}
                  </h2>
                  <p>
                    {[
                      s.hospital,
                      s.department,
                      s.unitLocation,
                      d?.description && s.description !== d.description
                        ? s.description
                        : null,
                    ]
                      .filter(Boolean)
                      .join("\n")}
                  </p>
                  {link("about", ui("About"))}
                </div>
              )}
              {(d?.order ?? defaultOrder).map((k) => (
                <Fragment key={k}>{blocks[k]}</Fragment>
              ))}
            </>
          )}
          {page === "about" && <About site={s} />}
          {page === "contact" && visit}
        </motion.div>
        <footer className={styles.pharmacyFooter}>
          <div data-quick="">
            <nav aria-label={ui("Footer")}>
              {keys.map((k) => (
                <Fragment key={k}>{link(k, ui(pages[k]), "")}</Fragment>
              ))}
            </nav>
            <div>
              {s.phone && (
                <a href={"tel:" + s.phone.replace(/[^+0-9]/g, "")}>{s.phone}</a>
              )}
              {s.email && (
                <a
                  href={
                    "mailto:" + encodeURIComponent(s.email).replace("%40", "@")
                  }
                >
                  {s.email}
                </a>
              )}
            </div>
            <HoursPanel hours={s.hours} summary />
          </div>
          {d?.footerNote && (
            <p className="px-6 pt-4 text-center whitespace-pre-line">
              {d.footerNote}
            </p>
          )}
          <p className="text-center text-sm pt-5 px-5">
            {ui(
              "For information only. Confirm medicine availability and pharmacy details directly with the pharmacy.",
            )}
          </p>
          <div className="mx-auto max-w-7xl flex items-center flex-wrap justify-between gap-4 p-6">
            <div>
              {(draft?.images.logo || s.logo) && (
                <Portrait src={draft?.images.logo || s.logo} />
              )}
              <strong>{s.name}</strong>
              <p className="text-sm">{ui(type)}</p>
            </div>
            {link("contact", ui("Contact pharmacy"), styles.footerAction)}
            <span className="text-sm">
              {ui("Powered by")} <strong>Pharmora</strong>
            </span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
