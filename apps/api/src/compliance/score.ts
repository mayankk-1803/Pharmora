import type {
  ReadinessSummary,
  ReadinessCategory,
  Risk,
  Finding,
} from "../../../../packages/types/compliance";
import type { Evaluation } from "./evaluate";
import { categories, risks } from "./schema";
export function weighted(rules: Evaluation[]) {
  const total = rules.reduce((sum, r) => sum + r.rule.weight, 0);
  if (!total) return null;
  const earned = rules.reduce(
    (sum, r) => sum + (r.status === "SATISFIED" ? r.rule.weight : 0),
    0,
  );
  return earned === total
    ? 100
    : Math.min(99, Math.round((100 * earned) / total));
}
export function score(
  results: Evaluation[],
  now: Date,
  lastAssessment: string | null,
) {
  const included = results.filter((r) => r.status !== "NOT_APPLICABLE");
  const unassessed = included.filter(
    (r) => r.status === "UNABLE_TO_ASSESS",
  ).length;
  const overallScore = weighted(included);
  const assessmentCoverage = included.length
    ? Math.floor((100 * (included.length - unassessed)) / included.length)
    : null;
  const readinessStatus =
    overallScore === null
      ? "No applicable rules"
      : unassessed
        ? "Incomplete"
        : overallScore >= 90
          ? "Excellent"
          : overallScore >= 75
            ? "Good"
            : overallScore >= 50
              ? "Needs Improvement"
              : "Critical Attention";
  const categoryScores = Object.fromEntries(
    categories.map((category) => [
      category,
      weighted(included.filter((r) => r.rule.category === category)),
    ]),
  ) as Record<ReadinessCategory, number | null>;
  const issues = results
    .flatMap((r) => r.issues)
    .sort(
      (a, b) =>
        risks.indexOf(a.severity) - risks.indexOf(b.severity) ||
        (a.date ?? "~").localeCompare(b.date ?? "~") ||
        a.ruleCode.localeCompare(b.ruleCode) ||
        a.record.localeCompare(b.record),
    );
  const severityCounts = Object.fromEntries(
    risks.map((level) => [
      level,
      issues.filter((i) => i.severity === level).length,
    ]),
  ) as Record<Risk, number>;
  const warnings = (code: string) =>
    issues.filter((i) => i.ruleCode === code).length;
  const licenceExpiries = warnings("LICENCE_SOON"),
    registrationExpiries = warnings("STAFF_SOON");
  const summary: ReadinessSummary = {
    overallScore,
    categoryScores,
    assessmentCoverage,
    readinessStatus,
    severityCounts,
    critical: severityCounts.CRITICAL,
    upcoming: licenceExpiries + registrationExpiries + warnings("EXPIRING"),
    licenceExpiries,
    registrationExpiries,
    outstanding: issues.length,
    satisfied: included.filter((r) => r.status === "SATISFIED").length,
    applicable: included.length,
    unassessed,
    excluded: results.length - included.length,
    evaluatedAt: now.toISOString(),
    lastAssessment,
  };
  const ruleVersions = results.map(({ rule, status, issues }) => ({
    code: rule.ruleCode,
    version: rule.version,
    weight: rule.weight,
    warningDays: rule.configuration.warningDays,
    status,
    affected: issues.length,
  }));
  return { summary, issues, ruleVersions };
}
// Bound the embedded evidence while preserving every rule outcome and exact totals.
export function snapshot(issues: Finding[]) {
  const counts = new Map<string, number>();
  const findings = issues.filter((i) => {
    const n = counts.get(i.ruleCode) ?? 0;
    counts.set(i.ruleCode, n + 1);
    return n < 40;
  });
  return {
    findings,
    recommendations: Array.from(new Set(findings.map((i) => i.action))),
    truncated: findings.length < issues.length,
  };
}
