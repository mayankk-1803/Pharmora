import type { Completion, Summary } from "./management";
export type Preferences = {
  landing: string;
  timezone: string;
  date: "short" | "medium" | "long";
  clock: string;
  currency: string;
  theme: "system" | "dark" | "light";
  density: string;
  collapsed: boolean;
  reduce: boolean;
  locale: string;
  charts: string[];
};
export type InventoryPreferences = {
  threshold: number;
  warningDays: number;
  tracked: boolean;
  fefo: boolean;
  visible: boolean;
  sort: string;
  limit: number;
  confirm: boolean;
};
export interface Dashboard {
  role?: "PHARMACY_OWNER" | "PHARMACIST" | "STAFF";
  permissions?: string[];
  preferences?: Preferences | null;
  inventoryDefaults?: InventoryPreferences;
  pending?: number;
  summary: Summary;
  completion: Completion;
  logo: string | null;
  pharmacy: {
    name: string;
    adminCode: string;
    slug: string;
    pharmacyType: string;
    address: string;
    businessPhone: string;
    businessEmail: string;
    onboardingStatus: "COMPLETED";
    profileComplete: boolean;
  };
  website: {
    status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED";
    theme: string | null;
    updatedAt: string | null;
    publishedAt: string | null;
    publicPath: string;
  } | null;
  setup: {
    completed: number;
    total: number;
    percentage: number;
    items: { label: string; state: "Completed" | "Pending" | "Unavailable" }[];
  };
  metrics: {
    inventory: import("./inventory").StockSummary;
    compliance: import("./compliance").ReadinessMetrics | null;
  };
  recentActivity: { description: string; at: string }[];
}
