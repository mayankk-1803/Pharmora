import { Injectable, NotFoundException, HttpException } from "@nestjs/common";
import { Types } from "mongoose";
import { Store } from "../auth/store";
import { RedisService } from "../redis/redis";
import { DisplayService } from "../websites/display";
import { audit, objectId, parse, type Owner } from "../management/scope";
import { scopeIds } from "../inventory/queries";
import { normalize } from "../inventory/rules";
import type {
  ReadinessMetrics,
  ReportCard,
  ReportDetail,
} from "../../../../packages/types/compliance";
import { RuleCatalogue } from "./catalogue";
import { evidence } from "./evidence";
import { evaluate, evaluators } from "./evaluate";
import { score, snapshot } from "./score";
import {
  assessInput,
  ruleQuery,
  reportQuery,
  reportDates,
  findingQuery,
  matches,
  paginate,
} from "./filters";
const card = {
  _id: 0,
  id: { $toString: "$_id" },
  overallScore: 1,
  categoryScores: 1,
  assessmentCoverage: 1,
  readinessStatus: 1,
  critical: 1,
  outstanding: 1,
  upcoming: 1,
  licenceExpiries: 1,
  registrationExpiries: 1,
  satisfied: 1,
  applicable: 1,
  excluded: 1,
  unassessed: 1,
  severityCounts: 1,
  evaluatedAt: 1,
  lastAssessment: "$evaluatedAt",
};
const throttled = () =>
  new HttpException("Wait before generating another assessment.", 429);
@Injectable()
export class ComplianceService {
  constructor(
    private db: Store,
    private catalogue: RuleCatalogue,
    private display: DisplayService,
    private redis: RedisService,
  ) {}
  private async current(o: Owner, now = new Date()) {
    const [data, rules, recent] = await Promise.all([
      evidence(this.db, this.display, o, now),
      this.catalogue.active(),
      this.db.reports
        .findOne(o.scope)
        .sort({ evaluatedAt: -1, _id: -1 })
        .select("evaluatedAt")
        .lean(),
    ]);
    const checks = evaluators(data, now);
    const outcomes = rules
      .filter((r) => r.applicablePharmacyTypes.includes(data.p.pharmacyType))
      .map((rule) => evaluate(rule, checks));
    return {
      ...score(outcomes, now, recent?.evaluatedAt.toISOString() ?? null),
      outcomes,
    };
  }
  async publication(o: Owner) {
    const { outcomes } = await this.current(o);
    return outcomes
      .filter(
        ({ rule, status }) =>
          status !== "NOT_APPLICABLE" &&
          ["PROFILE", "LICENCES", "PHARMACISTS", "WEBSITE"].includes(
            rule.category,
          ),
      )
      .map(({ rule, status }) => ({
        code: rule.ruleCode,
        label: rule.name,
        ok: status === "SATISFIED",
        required:
          rule.ruleCode === "WEB_BUSINESS" || rule.severity === "CRITICAL",
        hint: rule.remediation,
      }));
  }
  async summary(o: Owner) {
    return (await this.current(o)).summary;
  }
  async metrics(o: Owner): Promise<ReadinessMetrics> {
    const {
      overallScore,
      assessmentCoverage,
      readinessStatus,
      critical,
      outstanding,
      licenceExpiries,
      registrationExpiries,
      upcoming,
      lastAssessment,
    } = await this.summary(o);
    return {
      overallScore,
      assessmentCoverage,
      readinessStatus,
      critical,
      outstanding,
      licenceExpiries,
      registrationExpiries,
      upcoming,
      lastAssessment,
    };
  }
  async rules(o: Owner, input: unknown) {
    const q = parse(ruleQuery, input);
    const { outcomes } = await this.current(o);
    return paginate(
      outcomes
        .filter(
          ({ rule, status }) =>
            (!q.category || rule.category === q.category) &&
            (!q.status || q.status === status) &&
            (!q.severity || rule.severity === q.severity) &&
            (!q.q ||
              normalize(
                [rule.name, rule.ruleCode, rule.description].join(" "),
              ).includes(normalize(q.q))),
        )
        .map(({ rule, status, issues }) => ({
          ...rule,
          status,
          affected: issues.length,
        })),
      q,
    );
  }
  async findings(o: Owner, input: unknown) {
    const q = parse(findingQuery, input);
    const { issues, summary } = await this.current(o);
    return {
      ...paginate(
        issues.filter((i) => matches(i, q)),
        q,
      ),
      summary,
    };
  }
  async assess(o: Owner, input: unknown) {
    const { idempotencyKey: requestKey } = parse(assessInput, input);
    const replay = () =>
      this.db.reports
        .findOne({ ...o.scope, requestKey, evaluatedBy: o.userId })
        .select("_id")
        .lean();
    const existing = await replay();
    if (existing) return { id: String(existing._id) };
    const now = new Date(),
      period = Math.floor(now.getTime() / 30000);
    if (
      !(await this.redis.limit(
        [
          "pharmora",
          this.db.connection.name,
          "assessment",
          o.scope.tenantId,
          o.scope.pharmacyId,
        ].join(":"),
        4,
      ))
    )
      throw throttled();
    const { issues, summary, ruleVersions } = await this.current(o, now);
    const { lastAssessment, ...values } = summary;
    if (lastAssessment && now.getTime() - Date.parse(lastAssessment) < 30000) {
      const prior = await replay();
      if (prior) return { id: String(prior._id) };
      throw throttled();
    }
    try {
      return await this.db.connection.transaction(async () => {
        const report = await this.db.reports.create({
          ...o.scope,
          ...values,
          evaluatedAt: now,
          evaluatedBy: o.userId,
          period,
          requestKey,
          ruleVersions,
          ...snapshot(issues),
        });
        await audit(
          this.db,
          o,
          "READINESS_ASSESSED",
          "compliance_report",
          String(report._id),
        );
        return { id: String(report._id) };
      });
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === 11000) {
        const prior = await replay();
        if (prior) return { id: String(prior._id) };
        throw throttled();
      }
      throw error;
    }
  }
  async reports(o: Owner, input: unknown) {
    const { page, limit, category, severity, status, from, to } = parse(
      reportQuery,
      input,
    );
    const match = {
      ...scopeIds(o.scope),
      ...(status ? { readinessStatus: status } : {}),
      ...(from || to ? { evaluatedAt: reportDates(from, to) } : {}),
      ...(category || severity
        ? {
            findings: {
              $elemMatch: {
                ...(category ? { category } : {}),
                ...(severity ? { severity } : {}),
              },
            },
          }
        : {}),
    };
    const [result] = await this.db.reports.aggregate<{
      items: ReportCard[];
      count: { n: number }[];
    }>([
      { $match: match },
      { $sort: { evaluatedAt: -1, _id: -1 } },
      {
        $facet: {
          items: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $project: card },
          ],
          count: [{ $count: "n" }],
        },
      },
    ]);
    return { items: result.items, page, limit, total: result.count[0]?.n ?? 0 };
  }
  async report(o: Owner, id: string) {
    const [item] = await this.db.reports.aggregate<ReportDetail>([
      {
        $match: { ...scopeIds(o.scope), _id: new Types.ObjectId(objectId(id)) },
      },
      {
        $project: {
          ...card,
          findings: 1,
          recommendations: 1,
          ruleVersions: 1,
          truncated: 1,
        },
      },
    ]);
    if (!item) throw new NotFoundException();
    return item;
  }
}
