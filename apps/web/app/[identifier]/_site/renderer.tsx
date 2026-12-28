"use client";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  Menu,
  X,
  Search as Magnifier,
  ArrowRight,
  Moon,
  Sun,
  MapPin,
} from "lucide-react";
import { Card, useTheme } from "@pharmora/ui";
import type { PharmacySite, SitePage } from "@pharmora/types";
import { sitePath, pages, keys, query, type Search } from "./routes";
import {
  Section,
  Portrait,
  HoursPanel,
  Contact,
  About,
  Medicines,
  Amenities,
  Credential,
  action,
  quiet,
} from "./components";
import styles from "./website.module.css";
export type Navigate = (page: SitePage, search: Search) => void;
const field =
  "min-w-0 w-full min-h-11 rounded-xl border bg-card px-3 py-2 text-base text-foreground";
const disclaimer =
  "Details supplied by the pharmacy owner. Pharmora has not independently verified these records.";
export function Renderer({
  site: s,
  page,
  search,
  navigate,
}: {
  site: PharmacySite;
  page: SitePage;
  search: Search;
  navigate?: Navigate;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  const { setTheme, resolvedTheme } = useTheme();
  const home = page === "home";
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
        {label}
      </button>
    ) : (
      <a className={css} href={href}>
        {label}
      </a>
    );
  }
  const navigation = keys.map((k) => (
    <span key={k} aria-current={page === k ? "page" : undefined}>
      {link(
        k,
        pages[k],
        "block rounded-xl text-left text-sm py-3 px-3 hover:bg-muted " +
          (page === k ? "bg-muted font-bold" : "font-medium"),
      )}
    </span>
  ));
  const settings = {
    "--brand": s.theme.primary,
    "--primary": s.theme.action,
    "--accent": s.theme.accent,
    "--paper": s.theme.background,
    "--ink": s.theme.text,
    "--radius": s.theme.radius + "px",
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
        className="grid gap-3 text-foreground"
      >
        <div className="flex flex-col @lg:flex-row gap-2">
          <input
            className={field}
            type="search"
            name="q"
            aria-label="Search medicines"
            placeholder="Brand, generic or ingredient"
            maxLength={80}
            defaultValue={search.q}
          />
          <button className={action}>
            <Magnifier size={17} />
            Search
          </button>
        </div>
        {advanced && (
          <div className="grid gap-3 @2xl:grid-cols-4">
            {(["category", "form"] as const).map((k) => (
              <select
                className={field}
                key={k}
                name={k}
                aria-label={k === "form" ? "Dosage form" : "Category"}
                defaultValue={search[k] || ""}
              >
                <option value="">
                  {k === "form" ? "All forms" : "All categories"}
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
              aria-label="Sort medicines"
              className={field}
              name="sort"
              defaultValue={search.sort || "name"}
            >
              <option value="name">Brand A–Z</option>
              <option value="brand-desc">Brand Z–A</option>
              <option value="recent">Latest stock updates</option>
            </select>
            {link("medicines", "Clear filters")}
          </div>
        )}
      </form>
    );
  }
  const result = page === "medicines" ? s.medicines : s.records;
  const pagination = result &&
    (result.page > 1 || result.total > result.limit) && (
      <nav
        aria-label="Result pages"
        className="flex items-center flex-wrap justify-center gap-3"
      >
        {result.page > 1 &&
          link(page, "Previous", quiet, {
            ...search,
            page: String(result.page - 1),
          })}
        <span>
          Page {result.page} of{" "}
          {Math.max(1, Math.ceil(result.total / result.limit))}
        </span>
        {result.page * result.limit < result.total &&
          link(page, "Next", quiet, {
            ...search,
            page: String(result.page + 1),
          })}
      </nav>
    );
  const visit = (
    <div className="grid gap-5 @3xl:grid-cols-2">
      <Contact site={s} />
      <HoursPanel hours={s.hours} />
    </div>
  );
  const identity = (
    <>
      <Portrait src={s.logo} />
      <span className="leading-tight font-bold text-base">{s.name}</span>
    </>
  );
  const type = s.type === "HOSPITAL" ? "Hospital pharmacy" : "Retail pharmacy";
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={styles.site + " @container wrap-anywhere min-w-0 text-base"}
        style={settings}
      >
        <header className="bg-card border-b">
          <div className="mx-auto max-w-7xl p-4 @2xl:px-8 flex items-center gap-2">
            {link(
              "home",
              identity,
              "flex min-w-0 items-center gap-3 mr-auto text-left",
            )}
            <nav
              aria-label="Pharmacy website"
              className="hidden @5xl:flex shrink-0"
            >
              {navigation}
            </nav>
            <button
              className="p-3 rounded-xl hover:bg-muted"
              aria-label="Switch colour theme"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              <Moon size={18} className="dark:hidden" />
              <Sun size={18} className="hidden dark:block" />
            </button>
            <button
              className="@5xl:hidden p-2.5"
              aria-label="Open website menu"
              onClick={() => menu.current?.showModal()}
            >
              <Menu />
            </button>
            <dialog
              ref={menu}
              aria-label="Website menu"
              className="ml-auto h-dvh max-h-none w-80 max-w-[90vw] bg-card text-foreground p-5 backdrop:bg-slate-950/50"
            >
              <button
                className="block ml-auto p-3"
                aria-label="Close website menu"
                onClick={() => menu.current?.close()}
              >
                <X />
              </button>
              <nav className="grid gap-2">{navigation}</nav>
            </dialog>
          </div>
        </header>
        <motion.div
          initial={{ y: 4 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.18 }}
          className="max-w-7xl mx-auto grid gap-8 @2xl:gap-12 py-6 px-4 @2xl:px-8 @2xl:py-10"
        >
          <section
            className={
              styles.hero +
              " p-6 @2xl:p-10 @5xl:p-14 rounded-[var(--radius)] text-white grid gap-7 items-center " +
              (home ? "@4xl:grid-cols-[1.15fr_1fr]" : "")
            }
          >
            <div className="grid justify-items-start gap-4">
              <span className="rounded-full py-1.5 px-3 bg-white/15 text-sm font-semibold">
                {type}
              </span>
              <h1 className="font-bold text-3xl @2xl:text-5xl leading-tight tracking-tight">
                {home ? s.name : pages[page]}
              </h1>
              {!home && <p>{s.name}</p>}
              {home && s.description && (
                <p className="text-blue-50 leading-relaxed whitespace-pre-line">
                  {s.description}
                </p>
              )}
              {s.address && (
                <p className="flex items-start gap-2 text-sm text-blue-50">
                  <MapPin size={17} className="shrink-0" />
                  {s.address}
                </p>
              )}
              {home &&
                link(
                  "contact",
                  <>
                    Contact &amp; hours <ArrowRight size={16} />
                  </>,
                  "inline-flex gap-2 items-center font-semibold underline underline-offset-4",
                )}
            </div>
            {home && (
              <Card className="text-foreground grid gap-4 p-5 @lg:p-7">
                <h2 className="text-xl font-bold">Find a medicine</h2>
                {finder()}
                <p className="text-secondary text-sm">
                  Search by name or composition and confirm availability with
                  the pharmacy.
                </p>
              </Card>
            )}
          </section>
          {home && (
            <>
              {!!s.medicines?.items.length && (
                <Section
                  title="Available medicines"
                  link={link("medicines", "Browse directory")}
                >
                  <Medicines items={s.medicines.items} />
                </Section>
              )}
              <Amenities site={s} />
              {(s.primary || !!s.records?.items.length) && (
                <div className="grid gap-6 @3xl:grid-cols-2">
                  {s.primary && (
                    <Section
                      title="Primary pharmacist"
                      link={link("pharmacist", "View team")}
                    >
                      <Credential record={s.primary} />
                      <small className="text-secondary">{disclaimer}</small>
                    </Section>
                  )}
                  {!!s.records?.items.length && (
                    <Section
                      title="Drug licences"
                      link={link("licence", "View licences")}
                    >
                      {s.records.items.map((r, i) => (
                        <Credential record={r} key={i} />
                      ))}
                      <small className="text-secondary">{disclaimer}</small>
                    </Section>
                  )}
                </div>
              )}
              {visit}
            </>
          )}
          {page === "medicines" && (
            <>
              <Card className="p-4">{finder(true)}</Card>
              {s.medicines ? (
                <Section title={s.medicines.total + " results"}>
                  <Medicines items={s.medicines.items} />
                  {pagination}
                </Section>
              ) : (
                <p>Medicine availability is temporarily unavailable.</p>
              )}
            </>
          )}
          {page === "about" && <About site={s} />}
          {page === "contact" && visit}
          {(page === "licence" || page === "pharmacist") && (
            <>
              <p className="text-secondary">{disclaimer}</p>
              <div className="grid gap-4 @2xl:grid-cols-2">
                {s.records?.items.length ? (
                  s.records.items.map((r, i) => (
                    <Credential key={i} record={r} />
                  ))
                ) : (
                  <Card className="p-6">
                    No public records to display. Contact the pharmacy for
                    information.
                  </Card>
                )}
              </div>
              {pagination}
            </>
          )}
        </motion.div>
        <footer className="border-t bg-card">
          <div className="mx-auto max-w-7xl flex items-center flex-wrap justify-between gap-4 p-6">
            <div>
              <strong>{s.name}</strong>
              <p className="text-sm text-secondary">{type}</p>
            </div>
            {link("contact", "Contact pharmacy")}
            <span className="text-sm text-secondary">
              Powered by <strong>Pharmora</strong>
            </span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
