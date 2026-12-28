export type ReadinessCategory =
  "PROFILE" | "LICENCES" | "PHARMACISTS" | "INVENTORY" | "WEBSITE";
export type Risk = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type RuleStatus =
  | "SATISFIED"
  | "NEEDS_ATTENTION"
  | "CRITICAL"
  | "NOT_APPLICABLE"
  | "UNABLE_TO_ASSESS";
export interface ReadinessRule {
  ruleCode: string;
  name: string;
  description: string;
  category: ReadinessCategory;
  applicablePharmacyTypes: string[];
  severity: Risk;
  evaluatorKey: string;
  configuration: { warningDays?: number };
  weight: number;
  remediation: string;
  sourceReference: string | null;
  requirementType: "INTERNAL";
  version: number;
  isActive: boolean;
}
export interface Finding {
  ruleCode: string;
  title: string;
  description: string;
  category: ReadinessCategory;
  severity: Risk;
  status: RuleStatus;
  record: string;
  date?: string;
  action: string;
  path:
    "profile" | "licences" | "pharmacists" | "inventory" | "website-preview";
  weight: number;
  version: number;
}
export interface ReadinessMetrics {
  overallScore: number | null;
  assessmentCoverage: number | null;
  readinessStatus: string;
  critical: number;
  outstanding: number;
  upcoming: number;
  licenceExpiries: number;
  registrationExpiries: number;
  lastAssessment: string | null;
}
export interface ReadinessSummary extends ReadinessMetrics {
  categoryScores: Record<ReadinessCategory, number | null>;
  severityCounts: Record<Risk, number>;
  satisfied: number;
  applicable: number;
  unassessed: number;
  evaluatedAt: string;
  excluded: number;
}
export interface ReportCard extends ReadinessSummary {
  id: string;
}
export interface ReportDetail extends ReportCard {
  ruleVersions: {
    code: string;
    version: number;
    status: RuleStatus;
    weight: number;
    affected: number;
    warningDays?: number;
  }[];
  findings: Finding[];
  recommendations: string[];
  truncated: boolean;
}
