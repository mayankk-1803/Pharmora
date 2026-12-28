"use client";
import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, X } from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import type { PharmacySite, SitePage } from "@pharmora/types";
import type { Draft } from "../../../../../../packages/types/studio";
import { keys, pages, query, type Search } from "../../_site/routes";
import { Renderer } from "../../_site/renderer";
import { useResource, control } from "../controls";

export type Summary = {
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED";
  revision: number;
  draftRevision: number;
  version: number;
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
type Assessment = {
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
  summary,
  source,
  assessment: a,
  ask,
  busy,
  clear,
}: Props & { assessment: Assessment }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [opened, show] = useState(false),
    [reviewed, accept] = useState(false);
  const [page, select] = useState<SitePage>("home"),
    [search, filter] = useState<Search>({});
  const params = query(page, search);
  const data = useResource<PharmacySite>(
    "website/preview?section=" + page + (params ? "&" + params : ""),
  );
  const live = summary.status === "PUBLISHED",
    history = !!source;
  const action = history
    ? "Restore version " + a.version
    : live
      ? "Publish updates"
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
            {c.ok ? "Ready" : c.required ? "Blocking issue" : "Recommendation"}
          </span>
          <strong className="font-medium">{c.label}</strong>
          {!c.ok && <span className="block mt-1 text-secondary">{c.hint}</span>}
        </span>
      </li>
    );
  }
  return (
    <Card className="p-5 sm:p-6 grid gap-4 min-w-0">
      <div className="flex gap-3 flex-wrap items-center justify-between">
        <h2 className="font-bold text-lg">
          {history
            ? "Version " + a.version + (a.current ? " · Live" : "")
            : "Publication readiness"}
        </h2>
        {history && (
          <Button variant="ghost" onClick={clear}>
            Back to draft
          </Button>
        )}
      </div>
      {history && (
        <p className="text-sm text-secondary">
          Published {new Date(a.publishedAt!).toLocaleString("en-IN")} · Studio
          revision {draft?.revision}. Restoring creates a new version and keeps
          the saved draft.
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
              show(true);
              modal.current?.showModal();
            }}
          >
            <Eye size={16} />
            Review website
          </Button>
        </div>
      )}
      {stale && (
        <p role="alert">
          The publication or draft changed. Refresh before reviewing.
        </p>
      )}
      {!data.value && data.pending}
      <p className="font-semibold" role="status">
        {a.ready
          ? "Ready for owner review"
          : blockers.length + " blocking issues"}
      </p>
      <ul className="text-sm">
        {[...blockers, ...a.checks.filter((c) => c.required && c.ok)].map(item)}
      </ul>
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          Recommendations ({recommendations.length})
        </summary>
        <ul className="text-sm">{recommendations.map(item)}</ul>
      </details>
      <p className="text-sm text-secondary">
        These internal checks do not certify legal compliance or government
        approval. Stock availability and approved disclosures use current
        records.
      </p>
      {history &&
        draft &&
        (["logo", "heroImage"] as const).map(
          (slot) =>
            draft.images[slot] && (
              <button
                key={slot}
                className="text-left text-sm underline"
                disabled={busy || summary.status === "SUSPENDED"}
                onClick={() =>
                  ask(
                    "versions/" + source + "/revoke-image",
                    "Withdraw image approval?",
                    "This removes the image from every version that uses it. Upload a replacement in Studio to use it again.",
                    { slot },
                  )
                }
              >
                Withdraw {slot === "logo" ? "logo" : "hero image"} approval
              </button>
            ),
        )}
      {!a.current && (
        <Button
          disabled={!a.ready || !available || !reviewed || busy}
          onClick={() =>
            ask(
              route,
              action + "?",
              "Make this design, text and selected images public at /" +
                summary.slug +
                ". Current approved pharmacy information will appear across all six pages.",
              { review: a.review },
            )
          }
        >
          {action}
        </Button>
      )}
      {!reviewed && !a.current && (
        <p className="text-xs text-secondary">
          Open the preview and confirm your review to enable publication.
        </p>
      )}
      <dialog
        aria-label="Final website preview"
        ref={modal}
        onClose={() => show(false)}
        className="m-auto w-screen h-dvh max-w-none max-h-none open:flex flex-col bg-card text-foreground"
      >
        <div className="flex gap-3 items-center p-3 flex-wrap border-b">
          <strong className="mr-auto">
            Private preview · {history ? "Version " + a.version : "Saved draft"}
          </strong>
          <label className="sr-only" htmlFor="preview-page">
            Preview page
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
                {pages[k]}
              </option>
            ))}
          </select>
          <Button variant="ghost" onClick={() => modal.current?.close()}>
            <X size={16} />
            Close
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
          <div className="p-3 border-t flex justify-end">
            <Button
              disabled={!available}
              onClick={() => {
                accept(true);
                modal.current?.close();
              }}
            >
              I reviewed this website
            </Button>
          </div>
        )}
      </dialog>
    </Card>
  );
}
