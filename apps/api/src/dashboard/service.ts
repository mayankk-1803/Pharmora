import { ForbiddenException, Injectable } from "@nestjs/common";
import type { Dashboard } from "../../../../packages/types/dashboard";
import { Store } from "../auth/store";

const events: Record<string, string> = {
  TENANT_CREATED: "Workspace created",
  PHARMACY_CREATED: "Pharmacy registered",
  WEBSITE_DRAFT_CREATED: "Website draft created",
  DEFAULT_THEME_INITIALIZED: "Default theme selected",
  ONBOARDING_COMPLETED: "Pharmacy onboarding completed",
};

export function setup(profileComplete: boolean): Dashboard["setup"] {
  // Registration, verification and onboarding are prerequisites for this endpoint.
  const items: Dashboard["setup"]["items"] = [
    ...[
      "Account registration",
      "Email verification",
      "Pharmacy onboarding",
    ].map((label) => ({ label, state: "Completed" as const })),
    {
      label: "Pharmacy profile",
      state: profileComplete ? "Completed" : "Pending",
    },
    ...[
      "Drug licence",
      "Registered pharmacist",
      "Medicine inventory",
      "Website customization",
      "Website publication",
    ].map((label) => ({ label, state: "Unavailable" as const })),
  ];
  const total = items.filter((i) => i.state !== "Unavailable").length;
  const completed = items.filter((i) => i.state === "Completed").length;
  return {
    items,
    total,
    completed,
    percentage: Math.round((completed * 100) / total),
  };
}

@Injectable()
export class DashboardService {
  constructor(private db: Store) {}
  async read(
    tenantId: string,
    adminCode: string,
    userId: string,
  ): Promise<Dashboard> {
    const [p, ready] = await Promise.all([
      this.db.pharmacies
        .findOne({ tenantId, adminCode, status: "ACTIVE" })
        .select("name slug pharmacyType address businessPhone businessEmail")
        .lean(),
      this.db.users.exists({ _id: userId, onboardingStatus: "COMPLETED" }),
    ]);
    if (!p || !ready) throw new ForbiddenException();
    const scope = { tenantId, pharmacyId: p._id };
    const [site, theme, logs] = await Promise.all([
      this.db.websites
        .findOne(scope)
        .select("themeId status updatedAt publishedAt -_id")
        .lean(),
      this.db.themes.findOne(scope).select("preset").lean(),
      this.db.logs
        .find({ tenantId, event: { $in: Object.keys(events) } })
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .select("event createdAt -_id")
        .lean(),
    ]);
    const a = p.address;
    const address = [
      a?.addressLine1,
      a?.addressLine2,
      a?.locality,
      a?.city,
      a?.district,
      a?.state,
      a?.pinCode,
      a?.country,
    ]
      .filter(Boolean)
      .join(", ");
    const profileComplete = [
      p.name,
      p.pharmacyType,
      p.businessPhone,
      p.businessEmail,
      a?.addressLine1,
      a?.locality,
      a?.city,
      a?.district,
      a?.state,
      a?.pinCode,
      a?.country,
    ].every((v) => v?.trim());
    return {
      pharmacy: {
        name: p.name,
        slug: p.slug,
        pharmacyType: p.pharmacyType,
        adminCode,
        address,
        businessPhone: p.businessPhone ?? "",
        businessEmail: p.businessEmail ?? "",
        onboardingStatus: "COMPLETED",
        profileComplete,
      },
      website:
        site?.status === "DRAFT"
          ? {
              status: site.status,
              publicPath: "/" + p.slug,
              theme: theme?._id.equals(site.themeId) ? theme.preset : null,
              updatedAt: site.updatedAt?.toISOString() ?? null,
              publishedAt: site.publishedAt?.toISOString() ?? null,
            }
          : null,
      setup: setup(profileComplete),
      metrics: {
        inventory: { available: false, count: null },
        compliance: { available: false, score: null },
      },
      recentActivity: logs.map((l) => ({
        description: events[l.event],
        at: l.createdAt.toISOString(),
      })),
    };
  }
}
