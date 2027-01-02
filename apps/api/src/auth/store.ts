import { ticketSchema, masterSchema } from "../platform/assistance-schema";
import { invitation, preferences, settings } from "../workspace/schema";
import { ConfigService } from "@nestjs/config";
import { notification, bucket } from "../activity/schema";
import { version as websiteVersion, alias } from "../publishing/schema";
import { uploadIntent } from "../media/intent-schema";
import { imports, errors, staging } from "../imports/schema";
import { reportSchema, ruleSchema } from "../compliance/schema";
import {
  medicineSchema,
  inventorySchema,
  batchSchema,
  movementSchema,
} from "../inventory/schema";
import { licence, pharmacist, asset } from "../management/schema";
import { Module } from "@nestjs/common";
import mongoose, { Schema, Connection } from "mongoose";
import { Database, DatabaseModule } from "../database/database";
import { user } from "../users/schema";
import { membership } from "../memberships/schema";
import { audit } from "../audit-logs/schema";
import { tenant } from "../tenants/schema";
import { pharmacy } from "../pharmacies/schema";
import { draft } from "../onboarding/schema";
import { theme } from "../themes/schema";
import { website } from "../websites/schema";
const base = {
  userId: { type: Schema.Types.ObjectId, required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
} as const;
const oneTime = new Schema(
  { ...base, usedAt: Date },
  { timestamps: { createdAt: true, updatedAt: false } },
);
oneTime.index(
  { userId: 1 },
  {
    unique: true,
    name: "one_per_user",
    partialFilterExpression: { usedAt: null },
  },
);
const session = new Schema(
  {
    ...base,
    authenticatedAt: Date,
    lastActivityAt: Date,
    sessionFamilyId: { type: String, index: true, required: true },
    revokedAt: Date,
    replacedBySessionId: Schema.Types.ObjectId,
    userAgent: String,
  },
  { timestamps: true },
);
session.index({ userId: 1, revokedAt: 1, createdAt: -1 });
mongoose.set("transactionAsyncLocalStorage", true);
export class Store {
  constructor(
    readonly connection: Connection,
    readonly noticeDays = 90,
  ) {}
  readonly invitations = this.connection.model(
    "StaffInvitation",
    invitation,
    "staff_invitations",
  );
  readonly workspaceSettings = this.connection.model(
    "PharmacySettings",
    settings,
    "pharmacy_settings",
  );
  readonly preferences = this.connection.model(
    "UserPreference",
    preferences,
    "user_preferences",
  );
  readonly notifications = this.connection.model(
    "Notification",
    notification,
    "notifications",
  );
  readonly analytics = this.connection.model(
    "Analytics",
    bucket,
    "analytics_events",
  );
  readonly tenants = this.connection.model("tenant", tenant, "tenants");
  readonly pharmacies = this.connection.model(
    "pharmacy",
    pharmacy,
    "pharmacies",
  );
  readonly drafts = this.connection.model("draft", draft, "onboarding_drafts");
  readonly themes = this.connection.model("theme", theme, "themes");
  readonly versions = this.connection.model(
    "WebsiteVersion",
    websiteVersion,
    "website_versions",
  );
  readonly aliases = this.connection.model("SlugAlias", alias, "slug_aliases");
  readonly websites = this.connection.model("website", website, "websites");
  readonly users = this.connection.model("User", user, "users");
  readonly memberships = this.connection.model(
    "Membership",
    membership,
    "memberships",
  );
  readonly sessions = this.connection.model(
    "Session",
    session,
    "refresh_sessions",
  );
  readonly resets = this.connection.model(
    "Reset",
    oneTime,
    "password_reset_tokens",
  );
  readonly verifications = this.connection.model(
    "Verification",
    oneTime,
    "email_verification_tokens",
  );
  readonly imports = this.connection.model(
    "InventoryImport",
    imports,
    "inventory_imports",
  );
  readonly importErrors = this.connection.model(
    "ImportError",
    errors,
    "import_errors",
  );
  readonly staging = this.connection.model(
    "ImportStage",
    staging,
    "inventory_import_staging",
  );
  readonly tickets = this.connection.model(
    "Assistance",
    ticketSchema,
    "assistance_requests",
  );
  readonly master = this.connection.model(
    "MasterProduct",
    masterSchema,
    "master_medicines",
  );
  readonly medicines = this.connection.model(
    "Medicine",
    medicineSchema,
    "medicine_catalog",
  );
  readonly inventory = this.connection.model(
    "Inventory",
    inventorySchema,
    "inventory",
  );
  readonly batches = this.connection.model(
    "InventoryBatch",
    batchSchema,
    "inventory_batches",
  );
  readonly movements = this.connection.model(
    "Movement",
    movementSchema,
    "stock_movements",
  );
  readonly licences = this.connection.model(
    "Licence",
    licence,
    "drug_licences",
  );
  readonly pharmacists = this.connection.model(
    "Pharmacist",
    pharmacist,
    "pharmacists",
  );
  readonly uploadIntents = this.connection.model(
    "UploadIntent",
    uploadIntent,
    "upload_intents",
  );
  readonly assets = this.connection.model("Media", asset, "media_assets");
  readonly complianceRules = this.connection.model(
    "ComplianceRule",
    ruleSchema,
    "compliance_rules",
  );
  readonly reports = this.connection.model(
    "ComplianceReport",
    reportSchema,
    "compliance_reports",
  );
  readonly logs = this.connection.model("Audit", audit, "audit_logs");
  async log(event: string, userId: string, tenantId?: string) {
    await this.logs.create({ event, userId, tenantId });
  }
}
@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: Store,
      inject: [Database, ConfigService],
      useFactory: async (db: Database, config: ConfigService) => {
        if (!(await db.ping()))
          throw Error("Atlas unavailable during authentication initialization");
        const store = new Store(
          db.connection,
          config.getOrThrow<number>("NOTICE_DAYS"),
        );
        await Promise.all(
          [
            store.notifications,
            store.analytics,
            store.complianceRules,
            store.reports,
            store.users,
            store.tenants,
            store.pharmacies,
            store.drafts,
            store.websites,
            store.versions,
            store.aliases,
            store.themes,
            store.memberships,
            store.invitations,
            store.workspaceSettings,
            store.preferences,
            store.sessions,
            store.resets,
            store.verifications,
            store.logs,
            store.imports,
            store.importErrors,
            store.staging,
            store.master,
            store.tickets,
            store.medicines,
            store.inventory,
            store.batches,
            store.movements,
            store.licences,
            store.pharmacists,
            store.uploadIntents,
            store.assets,
          ].map((m) => m.createIndexes()),
        );
        return store;
      },
    },
  ],
  exports: [Store],
})
export class StoreModule {}
