"use client";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, ClipboardCheck } from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import type {
  Finding,
  ReadinessSummary,
  ReportDetail,
  ReadinessCategory,
  Risk,
  ReadinessRule,
  RuleStatus,
} from "@pharmora/types";
import { Block, Stats, useOwner, useResource } from "../controls";
export const labels: Record<ReadinessCategory, string> = {
  PROFILE: "Pharmacy profile",
  LICENCES: "Drug licences",
  PHARMACISTS: "Pharmacists",
  INVENTORY: "Inventory risks",
  WEBSITE: "Website readiness",
};
const colours: Record<Risk, string> = {
  CRITICAL: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  HIGH: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
  MEDIUM: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  LOW: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  INFO: "bg-muted text-secondary",
};
export const severities = Object.keys(colours) as Risk[];
export const categories = Object.keys(labels) as ReadinessCategory[];
export const readable = (s: string) => s.replaceAll("_", " ").toLowerCase();
export const stamp = (v: string | null) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }) + " IST"
    : "None saved";
const percent = (v: number | null) => (v === null ? "—" : v + "%");
function Badge({ risk }: { risk: Risk }) {
  return (
    <span
      className={"rounded-full py-1 px-2.5 text-xs font-bold " + colours[risk]}
    >
      {risk}
    </span>
  );
}
export function Critical({
  count,
  review,
}: {
  count: number;
  review?: () => void;
}) {
  if (!count) return null;
  return (
    <div
      role="status"
      className={
        "flex items-center flex-wrap gap-3 p-4 rounded-2xl " + colours.CRITICAL
      }
    >
      <AlertTriangle className="shrink-0" size={22} />
      <strong>
        {count} critical {count === 1 ? "finding" : "findings"} · Review
        promptly
      </strong>
      {review && (
        <Button variant="ghost" onClick={review}>
          Show critical findings
        </Button>
      )}
    </div>
  );
}
export function Overview({
  summary: s,
  filter,
}: {
  summary: ReadinessSummary;
  filter?: (c: ReadinessCategory) => void;
}) {
  return (
    <>
      <Card className="grid gap-5 p-5 sm:p-7 xl:grid-cols-[1fr_1.3fr] items-center">
        <div className="grid gap-3">
          <p className="text-secondary text-sm font-semibold">
            {filter ? "Live readiness" : "Saved readiness"} ·{" "}
            {stamp(s.evaluatedAt)}
          </p>
          <div className="flex items-baseline flex-wrap gap-2">
            <strong className="text-5xl tracking-tight">
              {s.overallScore ?? "—"}
            </strong>
            <span className="text-secondary">/ 100</span>
            <h2 className="font-bold text-xl">{s.readinessStatus}</h2>
          </div>
          {s.overallScore !== null && (
            <progress
              className="w-full accent-primary"
              aria-label="Internal readiness score"
              max={100}
              value={s.overallScore}
            />
          )}
          <p>
            Assessment coverage <strong>{percent(s.assessmentCoverage)}</strong>
          </p>
          <p>
            {s.satisfied} of {s.applicable} applicable rules satisfied ·{" "}
            {s.excluded} excluded
          </p>
          {s.unassessed > 0 && (
            <p className="font-semibold">
              {s.unassessed} rules could not be fully assessed. Review the
              missing evidence.
            </p>
          )}
          {filter && (
            <p className="text-secondary">
              Last saved assessment · {stamp(s.lastAssessment)}
            </p>
          )}
        </div>
        <div className="grid gap-3">
          <Stats
            items={[
              ["Critical findings", s.critical],
              ["Recommendations", s.outstanding],
              ["Upcoming dates", s.upcoming],
              ["Unassessed rules", s.unassessed],
            ]}
          />
          <p className="text-sm text-secondary">
            Upcoming dates include {s.licenceExpiries} licence and{" "}
            {s.registrationExpiries} registration warnings. Remaining warnings
            relate to stock.
          </p>
        </div>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => {
          const val = s.categoryScores[c];
          const content = (
            <>
              <span className="font-semibold">{labels[c]}</span>
              <strong className="text-xl">
                {val === null ? "Not applicable" : val + " / 100"}
              </strong>
              {val !== null && (
                <progress
                  aria-label={labels[c]}
                  max={100}
                  value={val}
                  className="w-full accent-primary"
                />
              )}
            </>
          );
          const css = "grid gap-3 text-left rounded-2xl border bg-card p-5";
          return filter ? (
            <button
              key={c}
              className={css + " hover:border-primary"}
              onClick={() => filter(c)}
            >
              {content}
              <span className="text-secondary text-xs">Review findings →</span>
            </button>
          ) : (
            <div key={c} className={css}>
              {content}
            </div>
          );
        })}
      </div>
      <details className="rounded-2xl border p-4">
        <summary className="cursor-pointer font-semibold">
          How readiness is calculated
        </summary>
        <p className="mt-3">
          The score is the percentage of applicable rule weight satisfied. An
          unresolved rule earns zero, regardless of how many records it affects.
          Unassessed rules remain in the denominator. Coverage measures the
          proportion of applicable rules assessed. Optional display choices and
          stock levels are internal recommendations. Privacy choices never need
          to change to use Pharmora.
        </p>
        <p className="mt-2">
          Excellent starts at 90, Good at 75 and Needs Improvement at 50. Below
          50 indicates Critical Attention. Missing evidence overrides the
          classification with Incomplete.
        </p>
      </details>
    </>
  );
}
export function Issue({ row: r }: { row: Finding }) {
  const { base } = useOwner();
  return (
    <details
      className="border rounded-2xl bg-card px-4 py-4"
      open={r.severity === "CRITICAL"}
    >
      <summary className="cursor-pointer">
        <Badge risk={r.severity} /> <strong className="ml-1">{r.title}</strong>
        <span className="block mt-2 text-secondary text-sm">
          {labels[r.category]} · {r.record} {r.date && " · " + r.date}
        </span>
      </summary>
      <div className="grid gap-3 mt-4 border-t pt-4">
        <p>{r.description}</p>
        <p>
          <strong>Suggested action</strong> · {r.action}
        </p>
        <p className="text-xs text-secondary">
          {r.ruleCode} v{r.version} · {readable(r.status)} · Weight {r.weight}
        </p>
        <Link
          className="font-semibold flex gap-2 items-center underline underline-offset-4"
          href={base + "/" + r.path}
        >
          Open{" "}
          {r.path === "website-preview"
            ? "website preview"
            : labels[r.category]}
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </details>
  );
}
export type RuleRow = ReadinessRule & { status: RuleStatus; affected: number };
export function Rule({ row: r }: { row: RuleRow }) {
  return (
    <details className="border rounded-2xl p-4 bg-card">
      <summary className="cursor-pointer">
        <Badge risk={r.severity} /> <strong>{r.name}</strong> ·{" "}
        {readable(r.status)}
      </summary>
      <div className="grid gap-2 mt-4">
        <p>{r.description}</p>
        <p>{r.remediation}</p>
        <p>
          {r.ruleCode} v{r.version} · {labels[r.category]} · Weight {r.weight} ·{" "}
          {r.affected} findings
        </p>
        <p>
          {r.applicablePharmacyTypes.join(" / ")}
          {r.configuration.warningDays &&
            " · " + r.configuration.warningDays + " day window"}{" "}
          · Internal guidance
        </p>
      </div>
    </details>
  );
}
export function Saved({ id }: { id: string }) {
  const { value: r, pending } = useResource<ReportDetail>(
    "compliance/reports/" + id,
  );
  if (!r) return pending;
  return (
    <>
      <h2 className="flex gap-2 items-center text-xl font-bold">
        <ClipboardCheck />
        Assessment snapshot
      </h2>
      <Critical count={r.critical} />
      <Overview summary={r} />
      <Block title="Recorded findings">
        <div className="grid gap-3">
          {r.truncated && (
            <p>
              Showing the first 40 examples per rule. Scores and counts include
              all findings.
            </p>
          )}
          {r.findings.length ? (
            r.findings.map((f, i) => <Issue key={i} row={f} />)
          ) : (
            <p>No issues recorded.</p>
          )}
        </div>
      </Block>
      <Block title="Rule versions at assessment">
        <ul className="divide-y">
          {r.ruleVersions.map((v) => (
            <li key={v.code} className="py-3">
              <strong>
                {v.code} v{v.version}
              </strong>{" "}
              · {readable(v.status)} · Weight {v.weight} · {v.affected} findings{" "}
              {v.warningDays && " · " + v.warningDays + " days"}
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
}
