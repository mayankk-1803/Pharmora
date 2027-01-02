"use client";
import { AnimatedButton } from "@/app/action-motion";
import { useCopy, useIndia } from "@/i18n/copy";

import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, X } from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import type { PharmacySite, SitePage } from "@pharmora/types";
import type { Draft } from "../../../../../../packages/types/studio";
import { keys, pages, query, type Search } from "../../_site/routes";
import { Renderer } from "../../_site/renderer";
import { CurtainLink as Link } from "@/app/transitions";
import { useOwner, useResource, control } from "../controls";

export type Summary = {
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED";
  revision: number;
  draftRevision: number;
  version: number;
  pendingCredentialImages?: number;
  changed: boolean;
  publishedAt: string | null;
  aliases: { slug: string; retiredAt: string }[];
};
type Check = {
  code: string;
  label: string;
  ok: boolean;
  required: boolean;
  hint: string;
};
export type Assessment = {
  checks: Check[];
  ready: boolean;
  revision: number;
  review: string;
  preview: Draft | null;
  version?: number;
  current?: boolean;
  publishedAt?: string;
  restoredFrom?: string;
};
export type Ask = (
  path: string,
  title: string,
  detail: string,
  body?: object,
) => void;
type Props = {
  compact?: boolean;
  published?: boolean;
  summary: Summary;
  source: string;
  ask: Ask;
  busy: boolean;
  clear: () => void;
};
export function Review(props: Props) {
  const { source } = props;
  const result = useResource<Assessment>(
    source ? "publishing/versions/" + source : "publishing/readiness",
  );
  return result.value ? (
    <Panel {...props} assessment={result.value} />
  ) : (
    result.pending
  );
}
function Panel({
  compact,
  published,
  summary,
  source,
  assessment: a,
  ask,
  busy,
  clear,
}: Props & { assessment: Assessment }) {
  const ui = useCopy();
  const india = useIndia();
  const { base } = useOwner();
  const [consent, agree] = useState(false);

  const modal = useRef<HTMLDialogElement>(null);
  const [opened, show] = useState(false);
  const [page, select] = useState<SitePage>("home"),
    [search, filter] = useState<Search>({});
  const params = query(page, search);
  const data = useResource<PharmacySite>(
    "website/preview?section=" +
      page +
      (source ? "&mediaVersion=" + encodeURIComponent(source) : "") +
      (params ? "&" + params : ""),
  );
  const live = summary.status === "PUBLISHED",
    history = !!source;
  const action = history
    ? "Restore saved design"
    : live
      ? "Update website"
      : "Publish website";
  const route = history
    ? "versions/" + source + "/rollback"
    : live
      ? "updates"
      : "publish";
  const blockers = a.checks.filter((c) => c.required && !c.ok),
    recommendations = a.checks.filter((c) => !c.required && !c.ok);
  const draft = a.preview;
  const stale =
    a.revision !== summary.revision ||
    (!history && !!draft && draft.revision !== summary.draftRevision);
  const available = !!draft && !!data.value && !stale;
  function item(c: Check) {
    const path =
      c.code === "LICENCE" || c.code === "STAFF"
        ? "website-preview?display=credentials"
        : c.code.startsWith("LICENCE")
          ? "licences"
          : /^(STAFF|PHARM)/.test(c.code)
            ? "pharmacists"
            : /^(THEME|IMAGES)/.test(c.code)
              ? "appearance"
              : c.code === "STATUS"
                ? "publishing"
                : c.code.startsWith("WEB_") && c.code !== "WEB_BUSINESS"
                  ? "website-preview"
                  : "profile";
    const Icon = c.ok ? CheckCircle2 : AlertCircle;
    return (
      <li
        key={c.code}
        className="flex gap-3 items-start py-3 border-b last:border-0"
      >
        <Icon
          className={
            "shrink-0 " +
            (c.ok
              ? "text-emerald-600 dark:text-emerald-400"
              : c.required
                ? "text-red-600 dark:text-red-300"
                : "text-amber-600 dark:text-amber-300")
          }
          size={18}
        />
        <span>
          <span className="sr-only">
            {c.ok
              ? ui("Ready")
              : c.required
                ? ui("Blocking issue")
                : ui("Recommendation")}
          </span>
          <strong className="font-medium">{ui(c.label)}</strong>
          {!c.ok && (
            <span className="block mt-1 text-secondary">
              {india.hindi && c.code === "DETAILS"
                ? "ज़रूरी प्रोफ़ाइल विवरण भरें।"
                : ui(c.hint)}{" "}
              <Link className="underline font-bold" href={base + "/" + path}>
                {india.hindi ? "सुधारें" : "Review"} ↗
              </Link>
            </span>
          )}
        </span>
      </li>
    );
  }
  return (
    <Card className="p-5 sm:p-6 grid gap-4 min-w-0">
      <div className="flex gap-3 flex-wrap items-center justify-between">
        <h2 className="font-bold text-lg">
          {history
            ? ui("Saved design") + (a.current ? ui(" · Live") : "")
            : ui("Website checklist")}
        </h2>
        {history && (
          <Button variant="ghost" onClick={clear}>
            {ui("Back to draft")}
          </Button>
        )}
      </div>
      {history && (
        <p className="text-sm text-secondary">
          {ui("Published")} {india.date(a.publishedAt!)}{" "}
          {ui(". Restoring keeps your saved draft.")}
        </p>
      )}
      {draft && (
        <div className="flex gap-3 flex-wrap items-center bg-muted rounded-xl p-4">
          <div className="flex -space-x-1">
            {[
              draft.design.primary,
              draft.design.secondary,
              draft.design.accent,
            ].map((color, i) => (
              <span
                key={i}
                className="size-6 border-2 border-card rounded-full"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <span className="capitalize text-sm mr-auto font-semibold">
            {draft.design.preset.replaceAll("_", " ").toLowerCase()}
          </span>
          <Button
            disabled={!available}
            onClick={() => {
              agree(false);
              show(true);
              modal.current?.showModal();
            }}
          >
            <Eye size={16} />
            {ui("Preview website")}
          </Button>
        </div>
      )}
      {stale && (
        <p role="alert">
          {ui("The publication or draft changed. Refresh before reviewing.")}
          {compact && <Button onClick={clear}>{ui("Refresh")}</Button>}
        </p>
      )}
      {!data.value && data.pending}
      <p className="font-semibold" role="status">
        {a.ready
          ? ui("Ready to publish")
          : blockers.length + ui(" blocking issues")}
      </p>
      <ul className="text-sm">{blockers.map(item)}</ul>
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          {ui("Complete")} · {a.checks.filter((c) => c.required && c.ok).length}
        </summary>
        <ul>{a.checks.filter((c) => c.required && c.ok).map(item)}</ul>
      </details>
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          {ui("Recommendations (")}
          {recommendations.length})
        </summary>
        <ul className="text-sm">{recommendations.map(item)}</ul>
      </details>
      <p className="text-sm text-secondary">
        {ui(
          "These internal checks do not certify legal compliance or government approval. Stock availability and approved disclosures use current records.",
        )}
      </p>
      {history &&
        draft &&
        (
          [
            "logo",
            "heroImage",
            "gallery1",
            "gallery2",
            "gallery3",
            "gallery4",
          ] as const
        ).map(
          (slot) =>
            draft.images[slot] && (
              <button
                key={slot}
                className="text-left text-sm underline"
                disabled={busy || summary.status === "SUSPENDED"}
                onClick={() =>
                  ask(
                    "versions/" + source + "/revoke-image",
                    ui("Withdraw image approval?"),
                    ui(
                      "This removes the image from all saved designs. Upload a replacement in Studio to use it again.",
                    ),
                    { slot },
                  )
                }
              >
                {ui("Withdraw")}{" "}
                {slot === "logo"
                  ? ui("logo")
                  : slot === "heroImage"
                    ? ui("hero image")
                    : slot}{" "}
                {ui("approval")}
              </button>
            ),
        )}
      {!a.current && a.ready && (
        <p className="text-sm">
          {ui("Open the preview to publish your changes.")}
        </p>
      )}
      <dialog
        aria-label={ui("Final website preview")}
        ref={modal}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => show(false)}
        className="m-auto w-screen h-dvh max-w-none max-h-none open:flex flex-col bg-card text-foreground"
      >
        <div className="flex gap-3 items-center p-3 flex-wrap border-b">
          <strong className="mr-auto">
            {ui("Private preview ·")}{" "}
            {history ? ui("Saved design") : ui("Saved draft")}
          </strong>
          <label className="sr-only" htmlFor="preview-page">
            {ui("Preview page")}
          </label>
          <select
            id="preview-page"
            className={control + " max-w-52"}
            value={page}
            onChange={(e) => {
              select(e.target.value as SitePage);
              filter({});
            }}
          >
            {keys.map((k) => (
              <option key={k} value={k}>
                {ui(pages[k])}
              </option>
            ))}
          </select>
          <Button
            disabled={busy}
            variant="ghost"
            onClick={() => modal.current?.close()}
          >
            <X size={16} />
            {ui("Close")}
          </Button>
        </div>
        <div className="flex-1 overflow-auto min-h-0" key={page + params}>
          {opened && data.value && draft ? (
            <Renderer
              draft={draft}
              page={page}
              search={search}
              site={data.value}
              navigate={(p, q) => {
                select(p);
                filter(q);
              }}
            />
          ) : (
            data.pending
          )}
        </div>
        {!a.current && (
          <div className="p-3 border-t flex flex-wrap gap-3 justify-end items-center">
            {compact && (
              <label className="text-sm flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => agree(e.target.checked)}
                />
                {india.hindi
                  ? "मैंने सार्वजनिक जानकारी और चित्रों की समीक्षा की है और प्रकाशन की अनुमति देता हूँ।"
                  : "I reviewed the public information and images and approve publication."}
              </label>
            )}
            <AnimatedButton
              busy={!!compact && busy && !published}
              success={!!published}
              data-liquid={route === "publish" ? "full" : undefined}
              disabled={!a.ready || !available || busy || (compact && !consent)}
              onClick={() => {
                if (!compact) modal.current?.close();
                ask(
                  route,
                  ui(action) + "?",
                  ui("Make this design, text and selected images public at /") +
                    summary.slug +
                    ui(
                      ". Current approved pharmacy information will appear across all four pages.",
                    ),
                  { review: a.review },
                );
              }}
            >
              {compact && live
                ? india.hindi
                  ? "अपडेट प्रकाशित करें"
                  : "Publish updates"
                : ui(action)}
            </AnimatedButton>
          </div>
        )}
      </dialog>
    </Card>
  );
}
