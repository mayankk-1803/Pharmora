"use client";
import { captureSuccess } from "@/app/burst";

import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { confirmAction } from "@/app/confirmation";
import { swashTab } from "@/app/transitions";
import { CopyButton } from "@/app/action-motion";
import { useState } from "react";
import { useTheme } from "@pharmora/ui";
import { CurtainLink as Link } from "@/app/transitions";
import { useCopy, useIndia } from "@/i18n/copy";
import {
  useOwner,
  useDirty,
  useResource,
  message,
  refreshDashboard,
} from "../controls";
import type {
  Preferences,
  InventoryPreferences,
} from "../../../../../../packages/types/dashboard";
type Entry<T> = { revision: number; values: T };
type Config = {
  general: Entry<Preferences>;
  inventory: Entry<InventoryPreferences>;
  notifications: Entry<{ muted: string[] }>;
  recent: { event: string; createdAt: string }[];
};
const ids = [
  "traffic",
  "stock",
  "readiness",
  "categories",
  "expiry",
  "movement",
  "searches",
  "qr",
];
const topics = [
  "low",
  "out",
  "expiry",
  "licences",
  "pharmacists",
  "imports",
  "publishing",
  "staff",
  "compliance",
];
export default function Settings() {
  const r = useResource<Config>("settings");
  return r.value ? <Editor initial={r.value} /> : r.pending;
}
function Editor({ initial }: { initial: Config }) {
  const { request, profile, data, base } = useOwner(),
    ui = useCopy(),
    india = useIndia(data.preferences),
    t = (en: string, hi: string) => (india.hindi ? hi : ui(en));
  const tabs = [
    t("General", "सामान्य"),
    t("Appearance", "दिखावट"),
    t("Inventory", "स्टॉक"),
    t("Notifications", "सूचनाएँ"),
    t("Account & security", "खाता और सुरक्षा"),
    t("Website", "वेबसाइट"),
    t("Privacy", "गोपनीयता"),
  ];
  const { theme } = useTheme();
  const [start] = useState<Config>(() =>
    initial.general.revision
      ? initial
      : {
          ...initial,
          general: {
            revision: 0,
            values: {
              ...initial.general.values,
              locale: india.hindi ? "hi" : "en",
              theme: theme === "dark" || theme === "light" ? theme : "system",
            },
          },
        },
  );
  const [tab, select] = useState(0),
    [saved, store] = useState(start),
    [form, set] = useState(start),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  const key = tab === 2 ? "inventory" : tab === 3 ? "notifications" : "general",
    dirty = JSON.stringify(saved[key]) !== JSON.stringify(form[key]);
  useDirty(dirty);
  const g = form.general.values,
    i = form.inventory.values,
    n = form.notifications.values.muted;
  const general = (patch: Partial<Preferences>) =>
    set({ ...form, general: { ...form.general, values: { ...g, ...patch } } });
  const inventory = (patch: Partial<InventoryPreferences>) =>
    set({
      ...form,
      inventory: { ...form.inventory, values: { ...i, ...patch } },
    });
  const pick = (
    label: string,
    value: string | number,
    opts: string[],
    change: (v: string) => void,
    labels?: string[],
  ) => (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {opts.map((o, j) => (
          <option value={o} key={o}>
            {labels?.[j] ?? ui(o)}
          </option>
        ))}
      </select>
    </label>
  );
  const toggle = (
    label: string,
    value: boolean,
    change: (v: boolean) => void,
  ) => (
    <label key={label}>
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  );
  const link = (path: string, title: string) => (
    <Link
      key={path}
      className="event accent"
      href={path.startsWith("/") ? path : base + "/" + path}
    >
      {title} ↗
    </Link>
  );
  const [copyStatus, setCopyStatus] = useState("");
  const address = data.website
    ? new URL(
        data.website.publicPath,
        process.env.NEXT_PUBLIC_APP_URL || location.origin,
      ).href
    : "";
  const site = (
    <>
      <p>
        {data.pharmacy.name} · {ui(data.website?.status ?? "Unavailable")}
      </p>
      <div className="cluster">
        <span dir="ltr" className="select-all">
          {address || data.pharmacy.slug}
        </span>
        {address && (
          <CopyButton
            plain
            className="accent"
            type="button"
            value={address}
            onCopied={() => {
              setCopyStatus(t("Website link copied.", "लिंक कॉपी हुआ।"));
            }}
            onFailure={() => {
              setCopyStatus(
                t(
                  "Select the address to copy it manually.",
                  "पता चुनकर कॉपी करें।",
                ),
              );
            }}
          >
            {t("Copy link", "लिंक कॉपी करें")}
          </CopyButton>
        )}
        <small role="status">{copyStatus}</small>
      </div>
    </>
  );
  const charts = india.hindi
    ? [
        "विज़िट",
        "उपलब्धता",
        "तैयारी",
        "श्रेणियाँ",
        "समाप्ति",
        "स्टॉक बदलाव",
        "खोज",
        "QR",
      ]
    : [
        "Website traffic",
        "Availability",
        "Readiness",
        "Categories",
        "Expiry",
        "Stock movement",
        "Searches",
        "QR visits",
      ];
  const notices = india.hindi
    ? [
        "कम स्टॉक",
        "स्टॉक समाप्त",
        "दवा समाप्ति",
        "दवा लाइसेंस",
        "फार्मासिस्ट पंजीकरण",
        "आयात",
        "प्रकाशन",
        "आमंत्रण",
        "अनुपालन",
      ]
    : [
        "Low stock",
        "Out of stock",
        "Medicine expiry",
        "Drug licences",
        "Pharmacist registrations",
        "Import processing",
        "Website publishing",
        "Staff invitations",
        "Compliance readiness",
      ];
  const tick = useSuccess();
  async function save() {
    wait(true);
    report("");
    try {
      const result = await request<{ revision: number }>(
        "settings/" + key,
        "PATCH",
        form[key],
      );
      const next = {
        ...form,
        [key]: { ...form[key], revision: result.revision },
      };
      tick.mark();
      captureSuccess(document.querySelector('[data-pop="settings"]'))();
      store(next);
      set(next);
      refreshDashboard();
    } catch (e) {
      report(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="desk">
      <h1>{ui("Settings")}</h1>
      <div className="preferences">
        <nav aria-label={ui("Settings")}>
          {tabs.map((label, j) => (
            <button
              key={label}
              disabled={busy}
              aria-pressed={tab === j}
              onClick={async (e) => {
                const target = e.currentTarget;
                if (
                  j === tab ||
                  (dirty && !(await confirmAction(ui("Discard changes?"))))
                )
                  return;
                swashTab(target, "settings:" + j, () => {
                  set(saved);
                  select(j);
                  report("");
                });
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <form
          className="surface"
          key={tab}
          onSubmit={(e) => {
            e.preventDefault();
            if (dirty) void save();
          }}
        >
          <h2>{tabs[tab]}</h2>
          <fieldset disabled={busy}>
            {tab === 0 && (
              <>
                {site}
                <p>
                  {t("Administration ID", "प्रशासन आईडी")} ·{" "}
                  {data.pharmacy.adminCode}
                </p>
                {link("profile", ui("Pharmacy Profile"))}
                {pick(
                  t("Open after sign-in", "लॉगिन के बाद"),
                  g.landing,
                  ["", "inventory", "analytics", "notifications", "compliance"],
                  (v) => general({ landing: v }),
                  [
                    "Dashboard",
                    "Inventory",
                    "Analytics",
                    "Notifications",
                    "Compliance",
                  ].map((x) => ui(x)),
                )}
                {pick(
                  t("Display timezone", "समय क्षेत्र"),
                  g.timezone,
                  ["Asia/Kolkata", "UTC"],
                  (timezone) => general({ timezone }),
                )}
                {pick(
                  t("Date format", "दिनांक प्रारूप"),
                  g.date,
                  ["short", "medium", "long"],
                  (date) => general({ date: date as Preferences["date"] }),
                  ["23/08/26", "23 Aug 2026", "23 August 2026"],
                )}
                {pick(t("Clock", "घड़ी"), g.clock, ["12", "24"], (clock) =>
                  general({ clock }),
                )}
                <p>
                  {t("Currency", "मुद्रा")} · ₹ {g.currency}
                </p>
              </>
            )}
            {tab === 1 && (
              <>
                {pick(
                  t("Theme", "थीम"),
                  g.theme,
                  ["light", "dark", "system"],
                  (theme) => general({ theme: theme as Preferences["theme"] }),
                  [ui("Light"), ui("Dark"), ui("System")],
                )}
                {pick(
                  t("Density", "घनत्व"),
                  g.density,
                  ["comfortable", "compact"],
                  (density) => general({ density }),
                  [t("Comfortable", "सामान्य"), t("Compact", "सघन")],
                )}
                {pick(
                  t("Language", "भाषा"),
                  g.locale,
                  ["en", "hi"],
                  (locale) => general({ locale }),
                  ["English", "हिन्दी"],
                )}
                {toggle(
                  t("Collapse sidebar", "साइडबार छोटा करें"),
                  g.collapsed,
                  (collapsed) => general({ collapsed }),
                )}
                {toggle(t("Reduce motion", "गति घटाएँ"), g.reduce, (reduce) =>
                  general({ reduce }),
                )}
                <h3>{t("Dashboard charts", "डैशबोर्ड चार्ट")}</h3>
                {ids.map((id, j) =>
                  toggle(charts[j], g.charts.includes(id), (on) =>
                    general({
                      charts: on
                        ? [...g.charts, id]
                        : g.charts.filter((x) => x !== id),
                    }),
                  ),
                )}
              </>
            )}
            {tab === 2 && (
              <>
                <h3>
                  {t("Defaults for new inventory only", "केवल नए स्टॉक के लिए")}
                </h3>
                <label>
                  {ui("Low-stock threshold")}
                  <input
                    type="number"
                    required
                    min={0}
                    max={1000000}
                    value={Number.isFinite(i.threshold) ? i.threshold : ""}
                    onChange={(e) =>
                      inventory({ threshold: e.target.valueAsNumber })
                    }
                  />
                </label>
                {pick(
                  t("Expiry warning days", "समाप्ति चेतावनी दिन"),
                  i.warningDays,
                  ["30", "60", "90"],
                  (v) => inventory({ warningDays: +v }),
                )}
                {toggle(t("Track batches", "बैच ट्रैक करें"), i.tracked, (tracked) =>
                  inventory({ tracked }),
                )}
                {toggle(
                  t("Public visibility", "सार्वजनिक दृश्यता"),
                  i.visible,
                  (visible) => inventory({ visible }),
                )}
                <h3>{t("Inventory workspace", "स्टॉक कार्यक्षेत्र")}</h3>
                {toggle(
                  t(
                    "Recommend earliest expiry first (FEFO)",
                    "पहले सबसे निकट समाप्ति सुझाएँ",
                  ),
                  i.fefo,
                  (fefo) => inventory({ fefo }),
                )}
                {toggle(
                  t(
                    "Extra confirmation for stock changes",
                    "स्टॉक बदलाव की अतिरिक्त पुष्टि",
                  ),
                  i.confirm,
                  (confirm) => inventory({ confirm }),
                )}
                {pick(
                  ui("Sort"),
                  i.sort,
                  ["name", "recent", "available"],
                  (sort) => inventory({ sort }),
                  [ui("Name"), ui("Recent"), ui("Available")],
                )}
                {pick(
                  t("Rows per page", "प्रति पृष्ठ पंक्तियाँ"),
                  i.limit,
                  ["10", "15", "25", "50"],
                  (v) => inventory({ limit: +v }),
                )}
              </>
            )}
            {tab === 3 && (
              <>
                <h3>{t("In-app alerts", "ऐप सूचनाएँ")}</h3>
                {topics.map((k, j) => {
                  const off = topics.filter(
                    (x, m) =>
                      n.includes(x) || (m < 3 && n.includes("inventory")),
                  );
                  return toggle(notices[j], !off.includes(k), (on) =>
                    set({
                      ...form,
                      notifications: {
                        ...form.notifications,
                        values: {
                          muted: on ? off.filter((x) => x !== k) : [...off, k],
                        },
                      },
                    }),
                  );
                })}
                <h3>{ui("Email")}</h3>
                <p>
                  {t(
                    "Security emails and requested invitations are sent automatically. Operational alerts use the inbox.",
                    "सुरक्षा ईमेल और आमंत्रण स्वचालित हैं। अन्य सूचनाएँ इनबॉक्स में मिलती हैं।",
                  )}
                </p>
              </>
            )}
            {tab === 4 && (
              <>
                <p>{profile.fullName}</p>
                <p>
                  {profile.email} · {t("Verified", "सत्यापित")}
                </p>
                {link(
                  "/account/security",
                  t(
                    "Password, sessions, revocation & sign out",
                    "पासवर्ड, सत्र और लॉग आउट",
                  ),
                )}
                <h3>{t("Recent account activity", "हाल की खाता गतिविधि")}</h3>
                {initial.recent.map((r, j) => (
                  <div key={j} className="event">
                    {ui(r.event.replaceAll("_", " "))}
                    <small>{india.stamp(r.createdAt)}</small>
                  </div>
                ))}
              </>
            )}
            {tab === 5 && (
              <>
                {site}
                {link(
                  "website-preview",
                  t(
                    "Preview & public information",
                    "पूर्वावलोकन और सार्वजनिक जानकारी",
                  ),
                )}
                {link("appearance", ui("Website Studio"))}
                {link("publishing", ui("Publishing"))}
                {link("qr", ui("QR Studio"))}
              </>
            )}
            {tab === 6 && (
              <>
                {link(
                  "website-preview",
                  t(
                    "Public information, approved credentials & pharmacist visibility",
                    "सार्वजनिक जानकारी, प्रमाणपत्र और फार्मासिस्ट दृश्यता",
                  ),
                )}
                {link("inventory", t("Medicine visibility", "दवा दृश्यता"))}
                {link("/privacy", ui("Privacy policy"))}
                {link("/terms", ui("Terms"))}
              </>
            )}
            {error && <p role="alert">{ui(error)}</p>}
            {tab < 4 && (
              <AnimatedButton
                data-pop="settings"
                data-liquid="subtle"
                busy={busy}
                success={tick.success}
                disabled={!dirty}
                className="primary"
                aria-live="polite"
              >
                {ui("Save changes")}
              </AnimatedButton>
            )}
          </fieldset>
        </form>
      </div>
    </div>
  );
}
