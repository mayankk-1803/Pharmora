"use client";
import {
  usePreviewCurtain,
  curtain,
  themeWipe,
  useSwipe,
} from "@/app/transitions";
import { useCopy } from "@/i18n/copy";

import { useIndia } from "@/i18n/copy";
import { Language } from "@/i18n/language";
import { directoryFlip } from "../../effects";
import { gsap } from "gsap";
import { CardGroup, useCardFlip } from "./expand";
import { useEntrance, useScene } from "../../motion";
import { Suggestions } from "./suggestions";
import { CurtainLink as Link } from "@/app/transitions";
import { Zoom } from "./gallery";
import { DirectoryVisual, directories } from "./directory-visual";
import { ContactActions } from "./contact-actions";
import Image from "next/image";
import type { Draft, Block } from "../../../../../packages/types/studio";
import { useRouter } from "next/navigation";
import {
  useTransition,
  useOptimistic,
  Fragment,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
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
import { DirectoryPage, Professionals } from "./directory";
import { useTheme } from "@pharmora/ui";
import type { PharmacySite, SitePage } from "@pharmora/types";
import { sitePath, pages, keys, query, type Search } from "./routes";
import {
  Section,
  Portrait,
  HoursPanel,
  Contact,
  About,
  OverviewStats,
  Amenities,
  Featured,
  Credential,
  action,
  quiet,
} from "./components";
import { Storefront, useHeaderFit } from "./storefront";
import styles from "./website.module.css";
import directoryStyles from "./directory.module.css";
export type Navigate = (page: SitePage, search: Search) => void;
function photo(s: PharmacySite, page: SitePage, images?: Draft["images"]) {
  if (page === "medicines")
    return (
      s.medicines?.items.find((m) => m.photo)?.photo ||
      s.medicineImage ||
      images?.heroImage ||
      images?.gallery1
    );
  if (page === "licence" && s.licenceImage) return s.licenceImage;
  if (page === "pharmacist" && (s.featuredPerson || s.primary))
    return (s.featuredPerson || s.primary)?.photo;
  if (s.records?.items.some((r) => !!r.name) === (page === "pharmacist"))
    return s.records?.items.find((r) => r.photo)?.photo;
}

function DirectoryCards({
  site,
  images,
  link,
  omit,
}: {
  site: PharmacySite;
  images?: Draft["images"];
  omit?: SitePage;
  link: (page: SitePage, label: ReactNode, css: string) => ReactNode;
}) {
  const ui = useCopy();
  const { hindi } = useIndia();
  const nav = useRef<HTMLElement>(null);
  useEntrance(() => {
    const el = nav.current;
    if (!el) return;
    if (!omit) return directoryFlip(el);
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
        .filter((k) => k !== omit)
        .map((page) => {
          const src = photo(site, page, images);
          const person = site.featuredPerson ?? site.primary,
            doc =
              site.records?.items.find((r) => r.photo) ??
              site.records?.items[0];
          const summary =
            page === "medicines" && site.medicines
              ? new Intl.NumberFormat(hindi ? "hi-IN" : "en-IN").format(
                  site.medicines.total,
                ) +
                (hindi ? " दवाएँ · उपलब्धता देखें" : " listed · Check availability")
              : page === "pharmacist"
                ? [person?.name, person?.qualification, person?.designation]
                    .filter(Boolean)
                    .join(" · ")
                : [doc?.category, doc?.authority].filter(Boolean).join(" · ");
          return (
            <div key={page}>
              {link(
                page,
                <>
                  <span className={styles.directoryPhoto}>
                    <DirectoryVisual key={page} page={page} approved={src} />
                  </span>
                  <span className={styles.directoryCopy}>
                    <span className={styles.directoryTitle}>
                      {ui(pages[page])}
                      <ArrowRight size={20} aria-hidden="true" />
                    </span>
                    {!omit && summary && (
                      <span className="text-sm leading-relaxed">{summary}</span>
                    )}
                  </span>
                </>,
                styles.directoryCard,
              )}
            </div>
          );
        })}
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
  const router = useRouter();
  const [pending, start] = useTransition();
  const [category, selectCategory] = useOptimistic(search.category);
  function filter(params: Search) {
    const qs = query("medicines", params);
    if (!pending && qs === query("medicines", search)) return;
    start(() => {
      selectCategory(params.category);
      router.push(sitePath(s.slug, "medicines") + (qs ? "?" + qs : ""), {
        scroll: false,
      });
    });
  }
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
  const heroImage =
    draft?.images[source?.primaryPhoto ?? "heroImage"] ||
    draft?.images.heroImage;
  const published = s.publication;
  const publicImages = published && {
    ...published.images,
    heroImage:
      published.images[published.design.primaryPhoto ?? "heroImage"] ||
      published.images.heroImage,
  };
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
  usePreviewCurtain(page, !!navigate);
  useCardFlip(root, page);
  useHeaderFit(root);
  const menu = useRef<HTMLDialogElement>(null);
  const { setTheme, resolvedTheme } = useTheme();
  const swipe = useSwipe({ right: () => menu.current?.close() });
  const home = page === "home";
  const aboutImage =
    heroImage || publicImages?.heroImage || draft?.images.gallery1;
  const directory = directories.find((key) => key === page);
  function link(
    to: SitePage,
    label: ReactNode,
    css = quiet,
    params: Search = {},
  ) {
    const outlined = css === quiet || css === directoryStyles.secondary;
    const liquid =
      css === action || css === directoryStyles.primary
        ? "full"
        : outlined && !Object.keys(params).length
          ? to === "licence" || to === "pharmacist"
            ? "subtle"
            : to === "about" ||
                to === "contact" ||
                (to === "medicines" && page !== "medicines")
              ? "full"
              : undefined
          : undefined;
    if (to === "licence" || to === "pharmacist") {
      params = { ...params, group: to };
      to = "about";
    }
    const qs = query(to, params);
    const href =
      sitePath(s.slug, to) +
      (qs ? "?" + qs : "") +
      (to === "about" && params.group ? "#detail-" + params.group : "");
    return navigate ? (
      <button
        type="button"
        data-liquid={liquid}
        className={liquid && outlined ? css + " wave-outline" : css}
        onClick={(event) => {
          const go = () => {
            menu.current?.close();
            navigate(to, params);
          };
          if (to === page || !curtain(event.currentTarget, "preview:" + to, go))
            go();
        }}
      >
        {typeof label === "string" ? ui(label) : label}
      </button>
    ) : (
      <Link
        prefetch={false}
        data-liquid={liquid}
        className={liquid && outlined ? css + " wave-outline" : css}
        href={href}
        onNavigate={
          page === "medicines" && to === page
            ? (e) => {
                e.preventDefault();
                filter(params);
              }
            : undefined
        }
      >
        {typeof label === "string" ? ui(label) : label}
      </Link>
    );
  }
  const navigation = keys.map((k) => (
    <span key={k} aria-current={page === k ? "page" : undefined}>
      {link(
        k,
        ui(pages[k]),
        "block text-left text-sm py-3 px-3 " +
          (page === k ? "font-semibold" : "font-medium"),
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
          if (navigate || page === "medicines") {
            e.preventDefault();
            const params: Search = {};
            new FormData(e.currentTarget).forEach((v, k) => {
              if (typeof v === "string" && v) params[k] = v;
            });
            if (navigate) navigate("medicines", params);
            else filter(params);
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
  const homePerson = s.primary?.photo
    ? s.primary
    : (s.featuredPerson ?? s.primary);
  const blocks = {
    medicines: d?.showMedicines !== false && !!s.medicines?.items.length && (
      <Section
        title={ui("Available medicines")}
        link={link(
          "medicines",
          hindi ? "सभी दवाएँ देखें" : "View all medicines",
          action,
        )}
      >
        <Featured items={s.medicines.items} />
      </Section>
    ),
    amenities: d?.showAmenities !== false && <Amenities site={s} />,
    credentials: (homePerson || !!s.records?.items.length) && (
      <div data-credentials="" className="grid gap-6 @3xl:grid-cols-2">
        {homePerson && (
          <Section
            title={hindi ? "हमारे फ़ार्मासिस्ट" : "Meet our pharmacist"}
            link={link("pharmacist", ui("View team"))}
          >
            <Credential record={homePerson} />
            <small className="text-secondary">{ui(disclaimer)}</small>
          </Section>
        )}
        {!!s.records?.items.length && (
          <Section
            title={ui("Drug licences")}
            link={link("licence", ui("View licences"))}
          >
            {s.records.items.slice(0, 1).map((r, i) => (
              <Credential record={r} index={i} key={i} />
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
        data-directory="list"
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
              data-wipe=""
              onClick={(e) =>
                themeWipe(e.currentTarget, () =>
                  setTheme(resolvedTheme === "dark" ? "light" : "dark"),
                )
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
              data-drawer="right"
              onClick={(event) => {
                if (event.target === event.currentTarget)
                  event.currentTarget.close();
              }}
              {...swipe}
              aria-label={ui("Website menu")}
              className="ml-auto h-dvh max-h-none w-80 max-w-[90vw] bg-card text-foreground p-5 backdrop:bg-plum-950/50"
            >
              <button
                className="block ml-auto p-3"
                aria-label={ui("Close website menu")}
                onClick={() => menu.current?.close()}
              >
                <X />
              </button>
              <div className="flex gap-3 items-center my-6">{identity}</div>
              <nav data-menu-links="" className="grid gap-2">
                {navigation}
              </nav>
            </dialog>
          </div>
        </header>
        <CardGroup
          key={page === "medicines" ? page : page + query(page, search)}
          initial={
            navigate && page === "about" && search.group
              ? "detail-" + search.group
              : ""
          }
          name={s.name}
          phone={s.phone}
          preview={!!navigate}
        >
          <motion.div
            initial={
              navigate && page !== "medicines" ? { y: 8, opacity: 0.8 } : false
            }
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.18 }}
            className="max-w-7xl mx-auto grid gap-8 @2xl:gap-12 py-6 px-4 @2xl:px-8 @2xl:py-10"
          >
            {page === "about" ? (
              <>
                <section className={styles.aboutHero}>
                  <div>
                    <small>
                      {ui(type)} {s.year && ui(" · Established ") + s.year}
                    </small>
                    <h1 data-live-title="">
                      {hindi ? s.name + " के बारे में" : "About " + s.name}
                    </h1>
                    <p>
                      {s.description ||
                        (hindi && d?.subtitleHi) ||
                        d?.subtitle ||
                        (hindi
                          ? "हमारी फ़ार्मेसी के बारे में जानें, हमारे लाइसेंस देखें और हमारी टीम से मिलें।"
                          : "Get to know our pharmacy, explore our credentials and meet our pharmacy team.")}
                    </p>
                    {s.address && (
                      <p className="text-sm flex items-start gap-2">
                        <MapPin size={17} className="shrink-0" />
                        {s.address}
                      </p>
                    )}
                    {s.hours.length === 7 && (
                      <HoursPanel summary hours={s.hours} />
                    )}
                    <div className="flex flex-wrap gap-2">
                      {link("contact", ui("Contact pharmacy"), action)}
                      {link(
                        "medicines",
                        hindi ? "दवाएँ देखें" : "Explore medicines",
                        quiet,
                      )}
                    </div>
                  </div>
                  <div data-photo="">
                    {aboutImage ? (
                      <Image
                        unoptimized
                        width={600}
                        height={450}
                        src={aboutImage}
                        alt={s.name}
                      />
                    ) : (
                      <Storefront />
                    )}
                  </div>
                </section>
                <OverviewStats site={s} />
              </>
            ) : directory ? (
              <DirectoryPage
                key={page}
                page={directory}
                pending={pending}
                category={category}
                image={photo(s, page, publicImages) || ""}
                site={s}
                link={link}
                search={search}
                finder={page === "medicines" ? finder(true) : null}
                pagination={pagination}
                disclaimer={ui(disclaimer)}
              >
                <DirectoryCards
                  site={s}
                  images={publicImages}
                  link={link}
                  omit={page}
                />
              </DirectoryPage>
            ) : (
              <section
                data-hero=""
                className={
                  styles.hero +
                  " p-6 @2xl:p-10 @5xl:p-14 rounded-[var(--radius)] text-white grid gap-7 items-center " +
                  "@4xl:grid-cols-[1.15fr_1fr]"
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
                    <span className="block" data-live-title="">
                      {home
                        ? d?.heading || s.name
                        : page === "contact"
                          ? hindi
                            ? "हमसे संपर्क करें"
                            : "Contact Us"
                          : ui(pages[page])}
                    </span>
                  </h1>
                  {((!home && page !== "contact") ||
                    (home && d?.heading && d.heading !== s.name)) && (
                    <p data-pharmacy-name="">{s.name}</p>
                  )}
                  {!home && (
                    <>
                      <p>{s.name}</p>
                      {page === "contact" ? (
                        <ContactActions phone={s.phone} whatsapp={s.whatsapp} />
                      ) : (
                        link("home", ui("Home"))
                      )}
                    </>
                  )}
                  {home && (d?.description || s.description) && (
                    <p className="text-plum-50 leading-relaxed whitespace-pre-line">
                      {d?.description || s.description}
                    </p>
                  )}
                  {page !== "contact" && s.address && (
                    <p className="flex items-start gap-2 text-sm text-plum-50">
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
                            data-liquid="full"
                            className="wave-outline"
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
                {!home && (
                  <div data-photo="">
                    {heroImage ? (
                      <Image
                        unoptimized
                        src={heroImage}
                        alt={s.name}
                        width={640}
                        height={480}
                        className="rounded-2xl object-contain max-h-72"
                      />
                    ) : (
                      <Storefront />
                    )}
                  </div>
                )}
                {home && (
                  <>
                    <div data-visual="">
                      <div data-photo="" aria-hidden="true">
                        {heroImage ? (
                          <Image
                            priority={!navigate}
                            unoptimized
                            width={840}
                            height={600}
                            alt=""
                            src={heroImage}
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
                                {link(
                                  "medicines",
                                  <span>{category}</span>,
                                  "",
                                  {
                                    category,
                                  },
                                )}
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
                <DirectoryCards site={s} images={publicImages} link={link} />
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
            {page === "about" && (
              <>
                <Professionals
                  site={s}
                  link={link}
                  disclaimer={ui(disclaimer)}
                />
                <About
                  site={s}
                  title={(hindi && d?.aboutTitleHi) || d?.aboutTitle}
                />
                {d?.stories?.map((row) => {
                  const body = (hindi && row.bodyHi.trim()) || row.body.trim(),
                    title = (hindi && row.titleHi.trim()) || row.title;
                  const src = row.image && draft?.images[row.image];
                  return row.enabled && body ? (
                    <section
                      key={row.id}
                      data-story=""
                      className={
                        "grid gap-8 items-center py-6 border-t " +
                        (src ? "@2xl:grid-cols-2" : "")
                      }
                    >
                      {src && (
                        <div className={row.right ? "@2xl:order-last" : ""}>
                          <Zoom src={src} label={title || s.name} />
                        </div>
                      )}
                      <div className="max-w-prose">
                        {title && (
                          <h2 className="text-3xl font-bold tracking-tight mb-4">
                            {title}
                          </h2>
                        )}
                        <p className="whitespace-pre-line leading-8">
                          {body
                            .split("**")
                            .map((part, i) =>
                              i % 2 ? <strong key={i}>{part}</strong> : part,
                            )}
                        </p>
                      </div>
                    </section>
                  ) : null;
                })}
                <div className="grid grid-cols-2 @3xl:grid-cols-4 gap-4 empty:hidden">
                  {(
                    ["gallery1", "gallery2", "gallery3", "gallery4"] as const
                  ).map((k) => {
                    const src = draft?.images[k];
                    return src ? (
                      <Zoom key={k} src={src} label={s.name + " · " + k} />
                    ) : null;
                  })}
                </div>
                <Amenities site={s} />
                {(s.hours.length === 7 || s.address) && (
                  <section
                    data-story=""
                    className="grid gap-4 @2xl:grid-cols-2"
                  >
                    {s.hours.length === 7 && (
                      <HoursPanel hours={s.hours} expanded />
                    )}
                    {s.address && (
                      <div className={styles.location}>
                        <h2>
                          <MapPin size={20} />
                          {hindi ? "स्थान" : "Location"}
                        </h2>
                        <address className="not-italic">{s.address}</address>
                        <a
                          data-liquid="full"
                          className={quiet + " wave-outline"}
                          target="_blank"
                          rel="noreferrer"
                          href={
                            "https://www.google.com/maps/dir/?api=1&destination=" +
                            encodeURIComponent(s.address)
                          }
                        >
                          {ui("Get directions")}
                        </a>
                      </div>
                    )}
                  </section>
                )}
                <div className={styles.aboutCta}>
                  {link("contact", ui("Contact pharmacy"), action)}
                </div>
              </>
            )}
            {page === "contact" && visit}
          </motion.div>
        </CardGroup>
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
