export const pages = [
  { path: "", label: "Platform overview" },
  { path: "pharmacies", label: "Pharmacies" },
  { path: "users", label: "Users" },
  { path: "websites", label: "Websites" },
  { path: "compliance-rules", label: "Compliance rules" },
  { path: "audit-logs", label: "Audit logs" },
  { path: "settings", label: "Settings" },
] as const;
export type Section = (typeof pages)[number]["path"];
export type Group = Exclude<Section, "" | "settings"> | "tenants";
export type Health = { database: boolean; redis: boolean; checkedAt: string };
export type Summary = {
  metrics: Record<string, number>;
  health: Health;
  activity: { event: string; createdAt: string }[];
};
type Entity = { _id: string; name: string; status: string };
export type Row = Entity & {
  fullName?: string;
  email?: string;
  emailVerifiedAt?: string;
  platformRole?: string;
  onboardingStatus?: string;
  adminCode?: string;
  city?: string;
  pharmacyType?: string;
  website?: string;
  tenant?: Entity;
  pharmacies?: Entity[];
  owners?: (Entity & {
    fullName: string;
    email: string;
    onboardingStatus: string;
  })[];
  memberships?: {
    userId?: string;
    tenantId: string;
    role: string;
    status: string;
  }[];
  tenants?: Entity[];
  url?: string;
  pharmacy?: Entity;
  versionNumber?: number;
  publishedAt?: string;
  publicationRevision?: number;
  history?: {
    versionNumber: number;
    publishedAt: string;
    restoredFrom?: string;
  }[];
  ruleCode?: string;
  description?: string;
  severity?: string;
  version?: number;
  weight?: number;
  applicablePharmacyTypes?: string[];
  allowedTypes?: string[];
  isActive?: boolean;
  mandatory?: boolean;
  createdAt?: string;
  event?: string;
  category?: string;
  summary?: string;
  resourceType?: string;
  resourceId?: string;
  userId?: string;
  tenantId?: string;
  pharmacyId?: string;
};
export type Result = {
  items: Row[];
  total: number;
  page: number;
  pageSize: number;
};
export type Call = <T>(path: string, body?: unknown) => Promise<T>;
export type Task = {
  row: Row;
  group: Group;
  kind: "activate" | "suspend" | "restore" | "revoke" | "edit";
  title: string;
};
export const control =
  "block mt-1 w-full min-w-0 min-h-11 rounded-xl border bg-background px-3 py-2 text-sm";
export const action =
  "min-h-11 px-3 rounded-xl border text-sm font-semibold hover:bg-muted disabled:opacity-50";
