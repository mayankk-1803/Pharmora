"use client";
import { problemCode } from "@/app/errors";
import { captureSuccess } from "@/app/burst";

import { websiteState } from "../sections";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { CopyButton, SuccessTick } from "@/app/action-motion";
import { useCopy, useIndia } from "@/i18n/copy";

import { CurtainLink as Link } from "@/app/transitions";
import { useState, useRef } from "react";
import { Button } from "@pharmora/ui";
import {
  Copy,
  ExternalLink,
  Globe,
  History,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import {
  useResource,
  useOwner,
  notifyMedia,
  Title,
  control,
  message,
  refreshDashboard,
} from "../controls";
import { Review, type Summary, type Ask } from "./review";

type Version = {
  id: string;
  version: number;
  preset: string;
  current: boolean;
  publishedAt: string;
  restoredFrom?: string;
};

export default function Publishing() {
  const ui = useCopy();

  const { value, pending, reload } = useResource<Summary>("publishing/status");
  const [notice, notify] = useState("");
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-5 min-w-0">
        <Title
          title={ui("My Website")}
          subtitle={ui("Review your saved design and manage public access.")}
        >
          <Button
            variant="ghost"
            onClick={() => {
              notify("");
              reload();
            }}
          >
            <RefreshCw size={16} />
            {ui("Refresh")}
          </Button>
        </Title>
        {notice && (
          <p
            role="status"
            className="flex gap-2 items-center rounded-xl p-3 bg-muted"
          >
            <SuccessTick />
            {ui(notice)}
          </p>
        )}
        {value ? (
          <Dashboard
            summary={value}
            done={(text) => {
              notify(text);
              reload();
              refreshDashboard();
            }}
          />
        ) : (
          pending
        )}
      </div>
    </MotionConfig>
  );
}
function Dashboard({
  summary: s,
  done,
}: {
  summary: Summary;
  done: (text: string) => void;
}) {
  const ui = useCopy();
  const { date, hindi } = useIndia();

  const { request, base, data } = useOwner(),
    modal = useRef<HTMLDialogElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const [reviewKey, recheck] = useState(0),
    [blocked, block] = useState(false);
  const [source, choose] = useState(""),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [feedback, say] = useState(""),
    [page, turn] = useState(1);
  const [prompt, setPrompt] = useState<{
    path: string;
    title: string;
    detail: string;
    body: object;
  }>();
  const [slug, edit] = useState(s.slug),
    [checked, mark] = useState(""),
    [result, report] = useState("");
  const versions = useResource<Version[]>(
    "publishing/versions?limit=6&page=" + page,
  );
  const live = s.status === "PUBLISHED",
    suspended = s.status === "SUSPENDED";
  const url = new URL("/" + s.slug, process.env.NEXT_PUBLIC_APP_URL).href;
  const ask: Ask = (path, title, detail, body = {}) => {
    tick.mark(false);
    block(false);
    setPrompt({ path, title, detail, body });
    fail("");
    modal.current?.showModal();
  };
  const tick = useSuccess();
  async function submit() {
    if (!prompt || busy) return;
    work(true);
    fail("");
    try {
      await request(
        "publishing/" + prompt.path,
        prompt.path === "slug" ? "PATCH" : "POST",
        { ...prompt.body, confirm: true, revision: s.revision },
      );
      tick.mark();
      if (prompt.path === "publish")
        captureSuccess(document.querySelector('[data-pop="publishing"]'))(
          "celebration",
        );

      modal.current?.close();
      notifyMedia(data.pharmacy.adminCode, data.pharmacy.slug);
      done(
        prompt.path === "slug"
          ? ui(
              "Address changed. Previous addresses will redirect while published.",
            )
          : prompt.path === "unpublish"
            ? ui("Website unpublished. Public access is off.")
            : prompt.path.endsWith("revoke-image")
              ? ui("Image approval withdrawn.")
              : ui("Your website is live."),
      );
    } catch (e) {
      block(
        ["PUBLISHING_BLOCKED", "STALE_RECORD"].includes(problemCode(e) ?? ""),
      );
      fail(message(e));
    } finally {
      work(false);
    }
  }
  async function check() {
    work(true);
    report("");
    mark("");
    try {
      const r = await request<{ available: boolean; slug: string }>(
        "publishing/slug?slug=" + encodeURIComponent(slug),
      );
      if (r.available) mark(r.slug);
      report(
        r.available
          ? ui("Available. Confirm to reserve this address.")
          : ui("Already reserved. Choose another address."),
      );
    } catch (e) {
      report(message(e));
    } finally {
      work(false);
    }
  }
  return (
    <>
      <motion.section
        initial={{ opacity: 0.9, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl p-5 sm:p-7 text-white bg-gradient-to-br from-plum-950 via-plum-900 to-plum-700 grid gap-5"
      >
        <div className="flex flex-wrap gap-3 items-center">
          <Globe size={21} />
          <span className="text-xs px-3 py-1.5 border border-white/30 rounded-full tracking-wider font-semibold">
            {ui(
              websiteState(s.status, s.changed || !!s.pendingCredentialImages),
            )}
          </span>
          <span className="text-sm text-plum-100 ml-auto">
            {s.version
              ? ui("Last published ") + date(s.publishedAt!)
              : ui("Never published")}
          </span>
        </div>
        <div>
          <p className="text-sm text-plum-100 mb-1">
            {ui("Public website address")}
          </p>
          <strong className="text-xl sm:text-2xl wrap-anywhere">{url}</strong>
        </div>
        <div className="flex gap-3 items-center flex-wrap">
          <CopyButton
            plain
            className="flex gap-2 items-center rounded-xl bg-white px-4 py-3 text-plum-950 font-semibold text-sm"
            value={url}
            onCopied={() => {
              say(ui("Address copied."));
            }}
            onFailure={() => {
              say(ui("Select the address above to copy it."));
            }}
          >
            <Copy size={16} />
            {ui("Copy URL")}
          </CopyButton>
          {live && (
            <>
              <a
                href={"/" + s.slug}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 p-2 text-sm"
              >
                <ExternalLink size={16} />
                {ui("View live website")}
              </a>
              <button
                disabled={busy}
                className="text-sm font-semibold underline underline-offset-4 p-2 ml-auto"
                onClick={() =>
                  ask(
                    "unpublish",
                    ui("Unpublish website?"),
                    ui(
                      "All four pages and previous addresses will become inaccessible. Saved designs and publication history will be retained.",
                    ),
                  )
                }
              >
                {ui("Unpublish website")}
              </button>
            </>
          )}
          <span role="status" className="text-sm">
            {ui(feedback)}
          </span>
        </div>
        <p className="border-t border-white/20 pt-4 text-sm">
          {suspended
            ? ui("Public access and publishing are suspended.")
            : live
              ? ui(
                  "Business contacts, address, hours and public medicine availability update automatically.",
                )
              : ui("Public access is off")}
        </p>
        {!!s.pendingCredentialImages && (
          <p
            role="status"
            className="rounded-xl border p-3 text-sm font-semibold"
          >
            {hindi
              ? "प्रकाशन की प्रतीक्षा में स्वीकृत चित्र"
              : "Approved credential images awaiting publication"}{" "}
            · {s.pendingCredentialImages}.{" "}
            {hindi
              ? "इन चित्रों को दिखाने के लिए नया संस्करण प्रकाशित करें। दोबारा अपलोड या अनुमोदन की ज़रूरत नहीं है।"
              : "Update your website to show these images."}
          </p>
        )}
      </motion.section>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start">
        <div ref={panel} tabIndex={-1} className="min-w-0 grid gap-4">
          <div className="flex gap-4 text-sm flex-wrap">
            {[
              ["appearance", "Website Studio"],
              ["website-preview?display=credentials", "Website information"],
              ["website-preview?display=medicines", "Medicine visibility"],
              ["compliance", "Readiness details"],
            ].map(([path, name]) => (
              <Link
                key={path}
                href={base + "/" + path}
                className="font-semibold hover:underline"
              >
                {ui(name)} <ArrowUpRight className="inline" size={14} />
              </Link>
            ))}
          </div>
          <Review
            key={source + reviewKey}
            summary={s}
            source={source}
            busy={busy}
            ask={ask}
            clear={() => choose("")}
          />
        </div>
        <div className="min-w-0 grid gap-5">
          <details className="rounded-2xl bg-card p-5 space-y-3">
            <summary className="font-bold cursor-pointer">
              <History size={18} />
              {ui("Publication history")}
            </summary>
            <p className="text-sm text-secondary">
              {ui("Choose a date to view or restore a saved design.")}
            </p>
            {versions.value ? (
              versions.value.length ? (
                versions.value.map((v) => (
                  <button
                    key={v.id}
                    aria-pressed={source === v.id}
                    className="p-3 text-left rounded-xl border aria-pressed:bg-muted hover:bg-muted"
                    onClick={() => {
                      choose(v.id);
                      panel.current?.focus();
                      panel.current?.scrollIntoView({ block: "start" });
                    }}
                  >
                    <strong>{ui("Saved design")}</strong>
                    {v.current && (
                      <span className="float-right text-xs font-semibold">
                        {ui("LIVE")}
                      </span>
                    )}
                    <span className="block text-sm capitalize">
                      {v.preset?.replaceAll("_", " ").toLowerCase()}{" "}
                      {v.restoredFrom ? ui("· Rollback") : ""}
                    </span>
                    <span className="text-xs text-secondary">
                      {date(v.publishedAt)}
                    </span>
                  </button>
                ))
              ) : (
                <p className="text-secondary text-sm">
                  {ui("No publications on this page.")}
                </p>
              )
            ) : (
              versions.pending
            )}
            {(page > 1 || s.version > 6) && (
              <div className="flex gap-2 items-center">
                <Button
                  variant="ghost"
                  disabled={page === 1}
                  onClick={() => turn(page - 1)}
                >
                  {ui("Previous")}
                </Button>
                {page}
                <Button
                  variant="ghost"
                  disabled={page * 6 >= s.version}
                  onClick={() => turn(page + 1)}
                >
                  {ui("Next")}
                </Button>
              </div>
            )}
          </details>
          <details className="rounded-2xl bg-card p-5 space-y-3 min-w-0">
            <summary className="font-bold cursor-pointer">
              {ui("Website address")}
            </summary>
            <p className="text-sm text-secondary">
              {ui(
                "Use lowercase letters, numbers and hyphens. Previous addresses stay reserved. Your six-digit admin code stays the same.",
              )}
            </p>
            <label className="text-sm font-semibold min-w-0">
              {ui("Public slug")}
              <input
                className={control}
                maxLength={80}
                disabled={busy || suspended}
                value={slug}
                onChange={(e) => {
                  edit(e.target.value);
                  mark("");
                  report("");
                }}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                disabled={!slug || slug === s.slug || suspended || busy}
                onClick={() => void check()}
              >
                {ui("Check availability")}
              </Button>
              <Button
                disabled={!slug || checked !== slug || busy || suspended}
                onClick={() =>
                  ask(
                    "slug",
                    ui("Change public address?"),
                    ui("Switch from /") +
                      s.slug +
                      ui(" to /") +
                      slug +
                      ui(
                        ". The old address will redirect to the new one while published and cannot be reused.",
                      ),
                    { slug },
                  )
                }
              >
                {ui("Change URL")}
              </Button>
            </div>
            <p role="status" className="text-sm">
              {ui(result)}
            </p>
            {s.aliases.length > 0 && (
              <details>
                <summary className="cursor-pointer text-sm font-semibold">
                  {ui("Previous addresses (")}
                  {s.aliases.length})
                </summary>
                {s.aliases.map((a) => (
                  <p key={a.slug} className="mt-2 text-sm wrap-anywhere">
                    /{a.slug} · {date(a.retiredAt)}
                  </p>
                ))}
              </details>
            )}
          </details>
        </div>
      </div>
      <dialog
        className="m-auto w-[min(92vw,28rem)] p-6 border rounded-2xl bg-card text-foreground backdrop:bg-plum-950/60"
        ref={modal}
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="confirm-title" className="font-bold text-xl">
          {ui(prompt?.title)}
        </h2>
        <p className="my-4 wrap-anywhere">{ui(prompt?.detail)}</p>
        {error && (
          <p role="alert" className="mb-4 text-red-700 dark:text-red-300">
            {ui(error)}
          </p>
        )}
        <div className="flex gap-2 justify-end">
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => modal.current?.close()}
          >
            {ui("Cancel")}
          </Button>
          {blocked ? (
            <Button
              onClick={() => {
                modal.current?.close();
                recheck((n) => n + 1);
                panel.current?.focus();
                panel.current?.scrollIntoView({ block: "start" });
              }}
            >
              {hindi ? "आवश्यकताएँ देखें" : "View Requirements"}
            </Button>
          ) : (
            <AnimatedButton
              data-pop="publishing"
              data-liquid={prompt?.path === "publish" ? "full" : undefined}
              busy={busy && !tick.success}
              success={tick.success}
              disabled={busy}
              onClick={() => void submit()}
            >
              {ui(
                prompt?.path === "unpublish"
                  ? "Unpublish website"
                  : prompt?.path === "publish"
                    ? "Publish website"
                    : prompt?.path === "updates"
                      ? "Update website"
                      : "Confirm",
              )}
            </AnimatedButton>
          )}
        </div>
      </dialog>
    </>
  );
}
