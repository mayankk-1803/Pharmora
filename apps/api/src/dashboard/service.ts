import { ComplianceService } from "../compliance/service";
import { InventoryService } from "../inventory/service";
import { Records } from "../management/records";
import { completion } from "../management/profile";
import { ForbiddenException, Injectable } from "@nestjs/common";
import type { Dashboard } from "../../../../packages/types/dashboard";
import { Store } from "../auth/store";

const legacy: Record<string, string> = {
  TENANT_CREATED: "Workspace created",
  PHARMACY_CREATED: "Pharmacy registered",
  WEBSITE_DRAFT_CREATED: "Website draft created",
  DEFAULT_THEME_INITIALIZED: "Default theme selected",
  ONBOARDING_COMPLETED: "Pharmacy onboarding completed",
};

const events: Record<string, string> = {
  ...legacy,
  QR_SETTINGS_SAVED: "QR preferences saved",
  WEBSITE_PUBLISHED: "Website published",
  WEBSITE_UPDATED: "Website updates published",
  WEBSITE_UNPUBLISHED: "Website unpublished",
  WEBSITE_ROLLED_BACK: "Website design restored",
  WEBSITE_SLUG_CHANGED: "Website address changed",
  WEBSITE_IMAGE_REVOKED: "Website image revoked",
  IMPORT_UPLOADED: "Inventory import uploaded",
  IMPORT_REVISED: "Import review edited",
  IMPORT_APPROVED: "Inventory import approved",
  IMPORT_APPLYING: "Inventory import started",
  IMPORT_CANCELLED: "Inventory import cancelled",
  IMPORT_COMPLETED: "Inventory import completed",
  IMPORT_PARTIALLY_COMPLETED: "Inventory import partially applied",
  IMPORT_FAILED: "Inventory import failed",
  THEME_DRAFT_SAVED: "Website draft saved",
  THEME_DRAFT_RESET: "Website draft reset",
  READINESS_ASSESSED: "Readiness assessment saved",
  WEBSITE_DISPLAY_UPDATED: "Website display preferences updated",
  VISIBILITY_UPDATED: "Inventory visibility updated",
  MEDICINE_CREATED: "Medicine added",
  MEDICINE_UPDATED: "Medicine updated",
  MEDICINE_ARCHIVED: "Medicine archived",
  MEDICINE_RESTORED: "Medicine restored",
  INVENTORY_CREATED: "Inventory item added",
  INVENTORY_UPDATED: "Inventory settings updated",
  INVENTORY_ARCHIVED: "Inventory item archived",
  INVENTORY_RESTORED: "Inventory item restored",
  BATCH_CREATED: "Batch added",
  BATCH_UPDATED: "Batch updated",
  STOCK_MOVED: "Stock movement recorded",
  PROFILE_UPDATED: "Pharmacy profile updated",
  CONTACT_UPDATED: "Business contacts updated",
  ADDRESS_UPDATED: "Business address updated",
  HOURS_UPDATED: "Opening hours updated",
  LICENCE_ADDED: "Drug licence added",
  LICENCE_UPDATED: "Drug licence updated",
  LICENCE_ARCHIVED: "Drug licence archived",
  LICENCE_RESTORED: "Drug licence restored",
  PHARMACIST_ADDED: "Pharmacist added",
  PHARMACIST_UPDATED: "Pharmacist updated",
  PHARMACIST_STATUS: "Pharmacist association updated",
  PHARMACIST_ARCHIVED: "Pharmacist archived",
  PHARMACIST_RESTORED: "Pharmacist restored",
  PRIMARY_CHANGED: "Primary pharmacist changed",
  PRIMARY_CLEARED: "Primary pharmacist cleared",
  MEDIA_ADDED: "Private file added",
  MEDIA_REPLACED: "Private file replaced",
  MEDIA_REMOVED: "Private file removed",
};
export function setup(
  profileComplete: boolean,
  licence = false,
  pharmacist = false,
): Dashboard["setup"] {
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
    { label: "Drug licence record", state: licence ? "Completed" : "Pending" },
    { label: "Active pharmacist", state: pharmacist ? "Completed" : "Pending" },
    ...["Website customization", "Website publication"].map((label) => ({
      label,
      state: "Unavailable" as const,
    })),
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
  constructor(
    private db: Store,
    private records: Records,
    private inventory: InventoryService,
    private compliance: ComplianceService,
  ) {}
  async read(
    tenantId: string,
    adminCode: string,
    userId: string,
  ): Promise<Dashboard> {
    const [p, ready] = await Promise.all([
      this.db.pharmacies
        .findOne({ tenantId, adminCode, status: "ACTIVE" })
        .select(
          "name slug pharmacyType address businessPhone businessEmail primaryPharmacist timezone",
        )
        .lean(),
      this.db.users.exists({ _id: userId, onboardingStatus: "COMPLETED" }),
    ]);
    if (!p || !ready) throw new ForbiddenException();
    const scope = { tenantId, pharmacyId: p._id };
    const [site, theme, logs, summary, inventory, compliance, logo] =
      await Promise.all([
        this.db.websites
          .findOne(scope)
          .select("themeId status updatedAt publishedAt -_id")
          .lean(),
        this.db.themes.findOne(scope).select("preset draft.preset").lean(),
        this.db.logs
          .find({
            tenantId,
            $or: [
              { pharmacyId: p._id, event: { $in: Object.keys(events) } },
              {
                pharmacyId: { $exists: false },
                event: { $in: Object.keys(legacy) },
              },
            ],
          })
          .sort({ createdAt: -1, _id: -1 })
          .limit(5)
          .select("event createdAt pharmacyId -_id")
          .lean(),
        this.records.summary(
          { tenantId, pharmacyId: String(p._id) },
          p.timezone ?? "Asia/Kolkata",
          p.primaryPharmacist?.toString(),
        ),
        this.inventory.summary({ tenantId, pharmacyId: String(p._id) }),
        this.compliance
          .metrics({ scope: { tenantId, pharmacyId: String(p._id) }, userId })
          .catch(() => null),
        this.db.assets
          .findOne({
            ...scope,
            kind: "profile",
            owner: p._id,
            slot: "logo",
            phase: "ATTACHED",
          })
          .select("_id")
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
    const progress = completion(p),
      profileComplete = progress.complete;
    return {
      summary,
      completion: progress,
      logo: logo ? String(logo._id) : null,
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
        site?.status === "DRAFT" ||
        site?.status === "PUBLISHED" ||
        site?.status === "UNPUBLISHED" ||
        site?.status === "SUSPENDED"
          ? {
              status: site.status,
              publicPath: "/" + p.slug,
              theme: theme?._id.equals(site.themeId)
                ? (theme.draft?.preset ?? theme.preset)
                : null,
              updatedAt: site.updatedAt?.toISOString() ?? null,
              publishedAt: site.publishedAt?.toISOString() ?? null,
            }
          : null,
      setup: setup(
        profileComplete,
        summary.licences.total > 0,
        summary.pharmacists.active > 0,
      ),
      metrics: {
        inventory,
        compliance,
      },
      recentActivity: logs.map((l) => ({
        description: events[l.event] + (l.pharmacyId ? "" : " · Workspace"),
        at: l.createdAt.toISOString(),
      })),
    };
  }
}
