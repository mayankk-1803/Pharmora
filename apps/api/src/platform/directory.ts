import { categoryFilter, describe } from "../activity/history";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Types, type PipelineStage } from "mongoose";
import { Database } from "../database/database";
import { RedisService } from "../redis/redis";
import { Store } from "../auth/store";
import { defaults } from "../compliance/rules";
import type { Filters, sections } from "./input";
const pageSize = 12;
const escape = (text: string) =>
  new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
const lookup = (
  from: string,
  localField: string,
  foreignField: string,
  as: string,
  fields: Record<string, 1>,
  match: Record<string, unknown> = {},
): PipelineStage.Lookup => ({
  $lookup: {
    from,
    localField,
    foreignField,
    as,
    pipeline: [{ $match: match }, { $project: fields }],
  },
});
const first = (field: string) => ({ $arrayElemAt: ["$" + field, 0] });
const account = {
  fullName: 1,
  email: 1,
  status: 1,
  onboardingStatus: 1,
} as const;
const farm = {
  name: 1,
  slug: 1,
  status: 1,
  pharmacyType: 1,
  tenantId: 1,
} as const;
const website = {
  status: 1,
  publishedAt: 1,
  versionNumber: 1,
  publicationRevision: 1,
  tenantId: 1,
  pharmacyId: 1,
} as const;
const log = {
  createdAt: 1,
  event: 1,
  userId: 1,
  pharmacyId: 1,
  tenantId: 1,
  resourceType: 1,
  resourceId: 1,
} as const;
@Injectable()
export class Directory {
  constructor(
    private db: Store,
    private database: Database,
    private redis: RedisService,
    private config: ConfigService,
  ) {}
  async health() {
    const [database, redis] = await Promise.all([
      this.database.ping(),
      this.redis.ping(),
    ]);
    return { database, redis, checkedAt: new Date() };
  }
  async overview() {
    const d = this.db;
    const [
      registered,
      verified,
      pharmacies,
      retail,
      hospitals,
      active,
      suspended,
      published,
      draft,
      unpublished,
      blocked,
      pending,
      completed,
      drafts,
      inventory,
      activity,
      health,
    ] = await Promise.all([
      d.users.countDocuments(),
      d.users.countDocuments({ emailVerifiedAt: { $ne: null } }),
      d.pharmacies.countDocuments(),
      d.pharmacies.countDocuments({ pharmacyType: "RETAIL" }),
      d.pharmacies.countDocuments({ pharmacyType: "HOSPITAL" }),
      d.tenants.countDocuments({ status: "ACTIVE" }),
      d.tenants.countDocuments({ status: "SUSPENDED" }),
      d.websites.countDocuments({ status: "PUBLISHED" }),
      d.websites.countDocuments({ status: "DRAFT" }),
      d.websites.countDocuments({ status: "UNPUBLISHED" }),
      d.websites.countDocuments({ status: "SUSPENDED" }),
      d.users.countDocuments({
        platformRole: "USER",
        onboardingStatus: "PENDING",
      }),
      d.users.countDocuments({
        platformRole: "USER",
        onboardingStatus: "COMPLETED",
      }),
      d.drafts.countDocuments(),
      d.inventory.countDocuments(),
      d.logs
        .find()
        .sort({ createdAt: -1, _id: -1 })
        .limit(8)
        .select("event createdAt")
        .lean(),
      this.health(),
    ]);
    return {
      metrics: {
        "Registered users": registered,
        "Verified users": verified,
        "Total pharmacies": pharmacies,
        "Retail pharmacies": retail,
        "Hospital pharmacies": hospitals,
        "Active tenants": active,
        "Suspended tenants": suspended,
        "Published websites": published,
        "Draft websites": draft,
        "Unpublished websites": unpublished,
        "Suspended websites": blocked,
        "Pending onboarding": pending,
        "Completed onboarding": completed,
        "Onboarding drafts": drafts,
        "Inventory records": inventory,
      },
      activity,
      health,
    };
  }
  async list(section: (typeof sections)[number], f: Filters) {
    const d = this.db;
    const models = {
      users: d.users,
      pharmacies: d.pharmacies,
      tenants: d.tenants,
      websites: d.websites,
      "audit-logs": d.logs,
      "compliance-rules": d.complianceRules,
    };
    const before: PipelineStage[] = [],
      after: PipelineStage.FacetPipelineStage[] = [];
    const filter: Record<string, unknown> = {};
    const query = escape(f.q);
    function text(...fields: string[]) {
      if (f.q) filter.$or = fields.map((k) => ({ [k]: query }));
    }
    if (f.status) filter.status = f.status;
    let order: Record<string, 1 | -1> = { createdAt: -1, _id: -1 };
    switch (section) {
      case "users":
        text("fullName", "email");
        if (f.status === "VERIFIED" || f.status === "UNVERIFIED") {
          delete filter.status;
          filter.emailVerifiedAt =
            f.status === "VERIFIED" ? { $ne: null } : null;
        }
        after.push(
          { $project: { ...account, platformRole: 1, emailVerifiedAt: 1 } },
          lookup("memberships", "_id", "userId", "memberships", {
            tenantId: 1,
            role: 1,
            status: 1,
          }),
          lookup("tenants", "memberships.tenantId", "_id", "tenants", {
            name: 1,
            status: 1,
          }),
        );
        break;
      case "pharmacies":
        text("name", "slug", "adminCode", "address.city");
        if (f.type) filter.pharmacyType = f.type;
        after.push(
          { $project: { ...farm, adminCode: 1, city: "$address.city" } },
          lookup("tenants", "tenantId", "_id", "tenants", {
            name: 1,
            status: 1,
          }),
          lookup(
            "memberships",
            "tenantId",
            "tenantId",
            "memberships",
            { userId: 1, status: 1, role: 1 },
            { role: "PHARMACY_OWNER" },
          ),
          lookup("users", "memberships.userId", "_id", "owners", account),
          lookup("websites", "_id", "pharmacyId", "sites", { status: 1 }),
          {
            $set: { tenant: first("tenants"), website: first("sites.status") },
          },
          { $unset: ["tenants", "sites"] },
        );
        break;
      case "tenants":
        text("name");
        after.push(
          { $project: { name: 1, status: 1 } },
          lookup("pharmacies", "_id", "tenantId", "pharmacies", farm),
        );
        break;
      case "websites":
        before.push(
          { $project: website },
          lookup("pharmacies", "pharmacyId", "_id", "pharmacies", farm),
          { $set: { pharmacy: first("pharmacies") } },
          { $unset: "pharmacies" },
        );
        text("pharmacy.name", "pharmacy.slug");
        after.push(
          {
            $set: {
              url: {
                $concat: [
                  this.config.getOrThrow<string>("FRONTEND_URL"),
                  "/",
                  "$pharmacy.slug",
                ],
              },
            },
          },
          {
            $lookup: {
              from: "website_versions",
              localField: "_id",
              foreignField: "websiteId",
              as: "history",
              pipeline: [
                { $sort: { versionNumber: -1 } },
                { $limit: 3 },
                {
                  $project: {
                    versionNumber: 1,
                    publishedAt: 1,
                    restoredFrom: 1,
                  },
                },
              ],
            },
          },
        );
        break;
      case "audit-logs":
        text("event", "resourceType");
        if (f.event) filter.event = f.event;
        if (f.userId) {
          const id = new Types.ObjectId(f.userId);
          filter.$and = [
            {
              $or: [{ userId: id }, { resourceType: "users", resourceId: id }],
            },
          ];
        }
        if (f.tenantId) filter.tenantId = new Types.ObjectId(f.tenantId);
        if (f.pharmacyId) filter.pharmacyId = new Types.ObjectId(f.pharmacyId);
        if (f.from || f.to)
          filter.createdAt = {
            ...(f.from ? { $gte: new Date(f.from + "T00:00:00+05:30") } : {}),
            ...(f.to ? { $lte: new Date(f.to + "T23:59:59.999+05:30") } : {}),
          };
        after.push({ $project: log });
        break;
      case "compliance-rules": {
        const supported = defaults.map((d) => d.ruleCode);
        before.push({ $match: { ruleCode: { $in: supported } } });
        if (f.history) {
          filter.ruleCode = f.history;
          order = { version: -1 };
        } else {
          before.push(
            { $sort: { ruleCode: 1, version: -1 } },
            { $group: { _id: "$ruleCode", latest: { $first: "$$ROOT" } } },
            { $replaceRoot: { newRoot: "$latest" } },
          );
          order = { ruleCode: 1 };
        }
        delete filter.status;
        if (f.status) filter.isActive = f.status === "ENABLED";
        if (f.type) filter.applicablePharmacyTypes = f.type;
        text("name", "ruleCode", "description");
        after.push({
          $project: {
            ruleCode: 1,
            name: 1,
            version: 1,
            description: 1,
            severity: 1,
            weight: 1,
            isActive: 1,
            applicablePharmacyTypes: 1,
            createdAt: 1,
            category: 1,
            mandatory: {
              $in: [
                "$ruleCode",
                defaults
                  .filter(
                    (d) =>
                      d.severity === "CRITICAL" ||
                      d.ruleCode === "WEB_BUSINESS",
                  )
                  .map((d) => d.ruleCode),
              ],
            },
            allowedTypes: {
              $switch: {
                branches: defaults.map((d) => ({
                  case: { $eq: ["$ruleCode", d.ruleCode] },
                  then: d.applicablePharmacyTypes,
                })),
                default: [],
              },
            },
          },
        });
        break;
      }
    }
    const pipeline: PipelineStage[] = [
      ...before,
      { $match: filter },
      { $sort: order },
      {
        $facet: {
          items: [
            { $skip: (f.page - 1) * pageSize },
            { $limit: pageSize },
            ...after,
          ],
          count: [{ $count: "total" }],
        },
      },
    ];
    const [result] = await d.connection
      .db!.collection(models[section].collection.name)
      .aggregate<{ items: unknown[]; count: { total: number }[] }>(pipeline)
      .toArray();
    return {
      items:
        section === "audit-logs"
          ? result.items.map((row) =>
              row &&
              typeof row === "object" &&
              "event" in row &&
              typeof row.event === "string"
                ? { ...row, ...describe(row.event) }
                : row,
            )
          : result.items,
      total: result.count[0]?.total ?? 0,
      page: f.page,
      pageSize,
    };
  }
}
