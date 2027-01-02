"use client";
import { AnimatedButton, useSuccess } from "@/app/action-motion";
import { swashTab } from "@/app/transitions";
import { useCopy, useIndia } from "@/i18n/copy";

import { useState, useRef } from "react";
import { ClipboardCheck, ArrowLeft, RefreshCw } from "lucide-react";
import { Button, Card } from "@pharmora/ui";
import type {
  ReadinessSummary,
  Finding,
  ReportCard,
  StockPage,
} from "@pharmora/types";
import {
  useOwner,
  useResource,
  Title,
  refreshDashboard,
  message,
  control,
} from "../controls";
import {
  categories,
  severities,
  labels,
  Saved,
  Issue,
  Rule,
  Critical,
  Overview,
  type RuleRow,
  readable,
} from "./panels";
const tabs = {
  overview: "Overview",
  findings: "Recommendations",
  rules: "Rule details",
  reports: "History",
};
type Tab = keyof typeof tabs;
const statuses = ["CRITICAL", "NEEDS_ATTENTION", "UNABLE_TO_ASSESS"];
const empty = {
  category: "",
  severity: "",
  status: "",
  from: "",
  to: "",
  q: "",
};
type Filters = typeof empty;
type Result = StockPage<Finding | ReportCard | RuleRow> & {
  summary?: ReadinessSummary;
};
function FiltersPanel({
  tab,
  filters,
  apply,
}: {
  tab: Tab;
  filters: Filters;
  apply: (v: Filters) => void;
}) {
  const ui = useCopy();

  const [values, set] = useState(filters);
  function props(key: keyof Filters) {
    return {
      className: control,
      value: values[key],
      onChange: (e: { target: { value: string } }) =>
        set({ ...values, [key]: e.target.value }),
    };
  }
  const history = tab === "reports";
  const options = history
    ? [
        "Excellent",
        "Good",
        "Needs Improvement",
        "Critical Attention",
        "Incomplete",
        "No applicable rules",
      ]
    : tab === "rules"
      ? [...statuses, "SATISFIED", "NOT_APPLICABLE"]
      : statuses;
  return (
    <form
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 border bg-card p-4 rounded-2xl"
      onSubmit={(e) => {
        e.preventDefault();
        apply(values);
      }}
    >
      {!history && (
        <label>
          {ui("Search")} {tab === "rules" ? ui("rules") : ui("findings")}
          <input type="search" maxLength={80} {...props("q")} />
        </label>
      )}
      <label>
        {ui("Category")}
        <select {...props("category")}>
          <option value="">{ui("All categories")}</option>
          {categories.map((c) => (
            <option value={c} key={c}>
              {ui(labels[c])}
            </option>
          ))}
        </select>
      </label>
      <label>
        {ui("Severity")}
        <select {...props("severity")}>
          <option value="">{ui("All severities")}</option>
          {severities.map((v) => (
            <option key={v} value={v}>
              {ui(v)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {ui("Status")}
        <select {...props("status")}>
          <option value="">{ui("All statuses")}</option>
          {options.map((v) => (
            <option key={v} value={v}>
              {ui(history ? v : readable(v))}
            </option>
          ))}
        </select>
      </label>
      {tab !== "rules" && (
        <>
          <label>
            {history ? ui("Assessed") : ui("Due")} {ui("from")}
            <input
              type="date"
              max={values.to || undefined}
              {...props("from")}
            />
          </label>
          <label>
            {ui("Through")}
            <input
              type="date"
              min={values.from || undefined}
              {...props("to")}
            />
          </label>
        </>
      )}
      <div className="flex flex-wrap gap-2 items-end">
        <Button>{ui("Apply filters")}</Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            set(empty);
            apply(empty);
          }}
        >
          {ui("Clear")}
        </Button>
      </div>
    </form>
  );
}
export default function Compliance() {
  const ui = useCopy();
  const india = useIndia();

  const { request, data } = useOwner();
  const [tab, choose] = useState<Tab>("overview"),
    [filters, set] = useState(empty),
    [page, go] = useState(1),
    [report, view] = useState(""),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [notice, tell] = useState("");
  const key = useRef<string | null>(null);
  const params = new URLSearchParams({ page: String(page), limit: "10" });
  for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
  const { value, pending, reload } = useResource<Result>(
    "compliance/" + (tab === "overview" ? "findings" : tab) + "?" + params,
  );
  function switchTo(t: Tab, filter: Partial<Filters> = {}) {
    set({ ...empty, ...filter });
    go(1);
    choose(t);
    view("");
    tell("");
  }
  const tick = useSuccess();
  async function assess() {
    if (busy) return;
    lock(true);
    fail("");
    tell("");
    try {
      key.current ??= crypto.randomUUID();
      const r = await request<{ id: string }>("compliance/assess", "POST", {
        idempotencyKey: key.current,
      });
      await tick.complete();
      key.current = null;
      view(r.id);
      tell("Assessment saved.");
      reload();
      refreshDashboard();
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  const critical =
    value?.summary?.critical ?? data.metrics.compliance?.critical ?? 0;
  return (
    <div className="grid min-w-0 gap-5 wrap-anywhere">
      <Title
        title={ui("Pharmacy Readiness")}
        subtitle={ui(
          "Readiness updates when you open this page. It is not government certification.",
        )}
      >
        <AnimatedButton
          busy={busy && !tick.success}
          success={tick.success}
          onClick={assess}
          disabled={busy || data.role !== "PHARMACY_OWNER"}
        >
          <ClipboardCheck size={18} />
          {ui("Save readiness report")}
        </AnimatedButton>
      </Title>
      {error && <p role="alert">{ui(error)}</p>}
      {notice && <p role="status">{ui(notice)}</p>}
      {report ? (
        <>
          <Button
            className="justify-self-start"
            variant="ghost"
            onClick={() => {
              view("");
              tell("");
            }}
          >
            <ArrowLeft size={16} />
            {ui("Back to")} {ui(tabs[tab])}
          </Button>
          <Saved id={report} />
        </>
      ) : (
        <>
          <nav
            aria-label={ui("Readiness views")}
            className="flex flex-wrap gap-2"
          >
            {(Object.keys(tabs) as Tab[]).map((t) => (
              <Button
                key={t}
                variant={t === tab ? "default" : "ghost"}
                data-subnav=""
                aria-pressed={t === tab}
                onClick={(e) => {
                  if (tab !== t)
                    swashTab(e.currentTarget, "compliance:" + t, () =>
                      switchTo(t),
                    );
                }}
              >
                {ui(tabs[t])}
              </Button>
            ))}
            <Button
              variant="ghost"
              onClick={() => {
                reload();
                refreshDashboard();
              }}
            >
              <RefreshCw size={16} />
              {ui("Refresh")}
            </Button>
          </nav>
          <Critical
            count={critical}
            review={() => switchTo("findings", { severity: "CRITICAL" })}
          />
          {tab !== "overview" && (
            <FiltersPanel
              key={tab + JSON.stringify(filters)}
              tab={tab}
              filters={filters}
              apply={(v) => switchTo(tab, v)}
            />
          )}
          {!value ? (
            pending
          ) : (
            <>
              {tab === "overview" && value.summary && (
                <Overview
                  summary={value.summary}
                  filter={(category) => switchTo("findings", { category })}
                />
              )}
              <h2 className="text-xl font-bold">
                {tab === "overview" ? ui("Needs attention") : tabs[tab]} ·{" "}
                {india.number(value.total)}
              </h2>
              {!value.items.length && (
                <Card className="p-5">
                  {tab === "reports"
                    ? ui(
                        "No saved reports yet. Choose Save readiness report to keep a copy.",
                      )
                    : tab === "rules"
                      ? ui("No matching rules.")
                      : ui("No findings match this view.")}
                </Card>
              )}
              {value.items.map((r, i) =>
                "overallScore" in r ? (
                  <Card
                    key={r.id}
                    className="flex flex-wrap gap-4 p-5 justify-between items-center"
                  >
                    <div>
                      <strong>
                        {india.stamp(r.evaluatedAt) ?? ui("None saved")} ·{" "}
                        {r.overallScore ?? "—"}/100
                      </strong>
                      <p>
                        {ui(r.readinessStatus)} · {r.assessmentCoverage ?? "—"}
                        {ui("% coverage")}
                      </p>
                      <p>
                        {r.critical} {ui("critical ·")} {r.outstanding}{" "}
                        {ui("recommendations")}
                      </p>
                    </div>
                    <Button onClick={() => view(r.id)}>
                      {ui("View report")}
                    </Button>
                  </Card>
                ) : "evaluatorKey" in r ? (
                  <Rule row={r} key={r.ruleCode} />
                ) : (
                  <Issue row={r} key={r.ruleCode + "-" + i + "-" + r.record} />
                ),
              )}
              {(value.total > value.limit || page > 1) && (
                <nav
                  className="flex flex-wrap gap-3 justify-between items-center"
                  aria-label={ui("Results pages")}
                >
                  <Button
                    variant="ghost"
                    disabled={page === 1}
                    onClick={() => go(page - 1)}
                  >
                    {ui("Previous")}
                  </Button>
                  <span>
                    {ui("Page")} {page} {ui("of")}{" "}
                    {Math.max(1, Math.ceil(value.total / value.limit))}
                  </span>
                  <Button
                    variant="ghost"
                    disabled={page * value.limit >= value.total}
                    onClick={() => go(page + 1)}
                  >
                    {ui("Next")}
                  </Button>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
