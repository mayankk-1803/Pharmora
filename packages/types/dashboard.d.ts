import type { Completion, Summary } from "./management";
export interface Dashboard {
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
