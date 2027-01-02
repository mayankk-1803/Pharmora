"use client";
import { useState } from "react";
import Image from "next/image";
import {
  Palette,
  Eye,
  Send,
  Pill,
  Settings,
  QrCode,
  Share2,
  ChartColumn,
  ArrowUpRight,
} from "lucide-react";
import { useCopy, useIndia } from "@/i18n/copy";
import { CurtainLink as Link } from "@/app/transitions";
import { Button } from "@pharmora/ui";
import { Counter } from "@/app/motion";
import { keys } from "../../_site/routes";
import { useOwner, useResource } from "../controls";
import type { Summary, Assessment } from "../publishing/review";
import { Links, Publish } from "./publish";
import { Performance } from "./performance";
import "./website.css";
type Overview = {
  listed: number;
  hidden: number;
  approvedLicences: number;
  approvedStaff: number;
  approvedImages: number;
  pendingImages: number;
  pendingRecords: number;
  updated: number | null;
  designChanged: boolean;
  qrSaved: boolean;
  logo?: string;
};
export default function Website() {
  const { base, data } = useOwner(),
    ui = useCopy(),
    { date, hindi } = useIndia(),
    t = (a: string, b: string) => (hindi ? b : a);
  const status = useResource<Summary & { overview: Overview }>(
      "publishing/status",
    ),
    ready = useResource<Assessment>("publishing/readiness");
  const [open, show] = useState(false),
    [feedback, say] = useState("");
  const s = status.value,
    a = ready.value;
  const dialog = open && (
    <Publish
      close={() => {
        show(false);
        status.reload();
        ready.reload();
      }}
    />
  );
  if (!s || !a)
    return (
      <div className="desk website-hub">
        {dialog}
        {!s ? status.pending : ready.pending}
      </div>
    );
  if (!s.overview)
    return (
      <p role="alert">
        {t(
          "Website overview requires the updated API.",
          "वेबसाइट के लिए अपडेटेड API चाहिए।",
        )}
      </p>
    );
  const o = s.overview,
    live = s.status === "PUBLISHED",
    locked = s.status === "SUSPENDED",
    url = new URL("/" + s.slug, process.env.NEXT_PUBLIC_APP_URL).href;
  const label = live
    ? t("Publish updates", "अपडेट प्रकाशित करें")
    : ui("Publish website");
  const required = a.checks.filter((c) => c.required),
    percent = Math.floor(
      (required.filter((c) => c.ok).length * 100) /
        Math.max(1, required.length),
    );
  const display = "website-preview?display=credentials",
    meds = "website-preview?display=medicines";
  const counts: [string, number, string][] = [
    [t("Public medicines", "सार्वजनिक दवाएँ"), o.listed, meds],
    [t("Hidden medicines", "छिपी दवाएँ"), o.hidden, meds],
    [t("Approved licences", "स्वीकृत लाइसेंस"), o.approvedLicences, "licences"],
    [
      t("Approved pharmacists", "स्वीकृत फार्मासिस्ट"),
      o.approvedStaff,
      "pharmacists",
    ],
    [
      t("Approved public images", "स्वीकृत सार्वजनिक चित्र"),
      o.approvedImages,
      "documents",
    ],
    [
      t("Images awaiting publication", "प्रकाशन की प्रतीक्षा में चित्र"),
      o.pendingImages,
      s.pendingCredentialImages ? display : "appearance",
    ],
    [t("Website pages", "वेबसाइट पेज"), keys.length, "website-preview"],
    [
      t("Credentials awaiting approval", "अनुमोदन की प्रतीक्षा में रिकॉर्ड"),
      o.pendingRecords,
      display,
    ],
  ];
  const suggestions = a.checks
    .filter((c) => !c.ok && ["HOURS", "LOGO", "CONTACT"].includes(c.code))
    .map((c) => [ui(c.hint), "profile"]);
  if (!o.listed)
    suggestions.push([
      t("List medicines in your public directory", "सार्वजनिक सूची में दवाएँ जोड़ें"),
      meds,
    ]);
  if (o.pendingImages)
    suggestions.push([
      t("Review images awaiting publication", "प्रकाशन से पहले चित्र जाँचें"),
      "website-preview",
    ]);
  if (live && !o.qrSaved)
    suggestions.push([
      t("Save your QR preferences", "QR प्राथमिकताएँ सहेजें"),
      "qr",
    ]);
  const actions: [typeof Eye, string, string][] = [
    [Palette, ui("Customize Website"), "appearance"],
    [Eye, ui("Website Preview"), "website-preview"],
    [Send, label, "publish"],
    [Pill, t("Public medicines", "सार्वजनिक दवाएँ"), meds],
    [
      Settings,
      t("Public display preferences", "सार्वजनिक प्रदर्शन सेटिंग"),
      display,
    ],
    [QrCode, ui("My QR Code"), "qr"],
    [Share2, ui("Share website"), "share"],
    [ChartColumn, t("Detailed analytics", "विस्तृत आँकड़े"), "analytics"],
  ];
  const logo = a.preview?.images.logo || o.logo;
  return (
    <div className="desk website-hub">
      {dialog}
      <div className="cluster">
        <button
          className="text-sm order-last"
          onClick={() => {
            status.reload();
            ready.reload();
          }}
        >
          {ui("Refresh")}
        </button>
        <h1 className="mr-auto">{ui("My Website")}</h1>
        <Link href={base + "/publishing"} className="text-sm underline">
          {ui("Publishing")} · {ui("Publication history")} ↗
        </Link>
      </div>
      <section className="rounded-3xl bg-gradient-to-br from-plum-950 via-plum-900 to-plum-700 text-white p-5 sm:p-7 grid gap-5">
        <div className="cluster">
          {logo && (
            <Image
              unoptimized
              width={60}
              height={60}
              src={logo}
              className="rounded-xl bg-white object-contain"
              alt=""
            />
          )}
          <div className="min-w-0 mr-auto wrap-anywhere">
            <strong className="text-2xl">{data.pharmacy.name}</strong>
            <p className="text-plum-100">{url}</p>
          </div>
          <strong className="rounded-full bg-white/15 px-4 py-2 text-sm">
            {live && s.changed
              ? t("Updates pending", "अपडेट बाकी हैं")
              : ui(
                  live
                    ? "Published"
                    : locked
                      ? "Suspended"
                      : s.status === "DRAFT"
                        ? "Draft"
                        : "Unpublished",
                )}
          </strong>
        </div>
        <Links url={url} live={live} />
        <div>
          <div className="flex justify-between text-sm mb-2">
            <span>
              {t("Website setup · required checks", "वेबसाइट सेटअप · ज़रूरी जाँच")}
            </span>
            <Counter value={percent + "%"} />
          </div>
          <div
            role="progressbar"
            aria-label={ui("Website checklist")}
            aria-valuenow={percent}
            className="bg-white/15 h-2 rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-gradient-to-r from-plum-300 to-plum-100 rounded-full origin-left motion-safe:animate-[grow-bar_.8s_ease-out] transition-all"
              style={{ width: percent + "%" }}
            />
          </div>
        </div>
        <div className="cluster text-sm text-plum-100">
          <span>
            {s.publishedAt
              ? ui("Last published ") + date(s.publishedAt)
              : ui("Never published")}
          </span>
          {o.updated && (
            <span>
              {t("Last updated", "अंतिम बदलाव")} · {date(new Date(o.updated))}
            </span>
          )}
        </div>
        {live && s.changed && (
          <p>
            {o.designChanged &&
              t(
                "Design or website content changed. ",
                "डिज़ाइन या सामग्री बदली है। ",
              )}
            {!!o.pendingImages && counts[5][0] + " · " + o.pendingImages}
          </p>
        )}
        {live && (
          <p className="text-sm">
            {ui(
              "Business contacts, address, hours and public medicine availability update automatically.",
            )}
          </p>
        )}
        <div className="cluster">
          <Button disabled={locked} onClick={() => show(true)}>
            {label}
          </Button>
          <Link href={base + "/website-preview"}>
            {ui("Preview website")} ↗
          </Link>
        </div>
      </section>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
        {actions.map(([Icon, title, path]) => {
          const body = (
            <>
              <Icon size={20} />
              {title}
            </>
          );
          return ["share", "publish"].includes(path) ? (
            <button
              key={path}
              className="hub-action"
              disabled={path === "share" ? !live : locked}
              onClick={async () => {
                if (path === "publish") return show(true);
                try {
                  if (navigator.share) await navigator.share({ url });
                  else {
                    await navigator.clipboard.writeText(url);
                    say(ui("Address copied."));
                  }
                } catch (e) {
                  if ((e as Error).name !== "AbortError") say(url);
                }
              }}
            >
              {body}
            </button>
          ) : (
            <Link key={path} className="hub-action" href={base + "/" + path}>
              {body}
            </Link>
          );
        })}
      </div>
      {feedback && <output className="break-all">{feedback}</output>}
      {live ? (
        <Performance />
      ) : (
        <section className="surface">
          <h2>{ui("Analytics")}</h2>
          <p>
            {t(
              "Publish your website to see visitor trends, medicine searches and contact activity.",
              "विज़िटर, दवा खोज और संपर्क के आँकड़े देखने के लिए वेबसाइट प्रकाशित करें।",
            )}
          </p>
        </section>
      )}
      <section className="surface">
        <h2>{t("Website content", "वेबसाइट सामग्री")}</h2>
        <div className="grid sm:grid-cols-2 gap-x-6">
          {counts.map(([name, n, path]) => (
            <Link
              className="flex items-center gap-3 py-3 text-sm border-b hover:underline"
              href={base + "/" + path}
              key={name}
            >
              <span className="mr-auto">{name}</span>
              <b>
                <Counter value={String(n)} />
              </b>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
      </section>
      {!!suggestions.length && (
        <section className="surface">
          <h2>{t("Website improvement suggestions", "वेबसाइट सुधार सुझाव")}</h2>
          {suggestions.map(([name, path]) => (
            <Link
              className="block hover:underline"
              key={name}
              href={base + "/" + path}
            >
              {name} ↗
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
