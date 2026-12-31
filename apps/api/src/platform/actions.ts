import { recentActivity } from "../auth/idle";
import { notifyEvent } from "../activity/events";
import {
  Injectable,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { Store } from "../auth/store";
import type { Identity } from "../common/types/auth";
import { defaults } from "../compliance/rules";
import { stale } from "../management/scope";
import type { Action, Resource, Revision } from "./input";
@Injectable()
export class Actions {
  constructor(private db: Store) {}
  private async authorize(actor: Identity) {
    // Touch the active actor so concurrent cross-suspensions cannot remove both administrators.
    const locked = await this.db.users.updateOne(
      {
        _id: actor.id,
        status: "ACTIVE",
        platformRole: "SUPER_ADMIN",
        emailVerifiedAt: { $ne: null },
      },
      { $currentDate: { updatedAt: true } },
      { timestamps: false },
    );
    if (
      !locked.matchedCount ||
      !(await this.db.sessions.exists({
        _id: actor.sessionId,
        ...recentActivity(),
        userId: actor.id,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }))
    )
      throw new ForbiddenException();
  }
  async change(actor: Identity, kind: Resource, id: string, d: Action) {
    return this.db.connection.transaction(async () => {
      await this.authorize(actor);
      const meta: { tenantId?: string; pharmacyId?: string } = {};
      if (kind === "websites") {
        const site = await this.db.websites
          .findById(id)
          .select("tenantId pharmacyId status publicationRevision")
          .lean();
        if (
          !site ||
          d.current !== site.status ||
          d.revision !== (site.publicationRevision ?? 0)
        )
          throw stale();
        if (
          site.status === "SUSPENDED"
            ? d.action !== "restore"
            : d.action !== "suspend"
        )
          throw new BadRequestException();
        const write = await this.db.websites.updateOne(
          {
            _id: id,
            status: site.status,
            tenantId: site.tenantId,
            pharmacyId: site.pharmacyId,
            publicationRevision: site.publicationRevision ?? { $exists: false },
          },
          {
            $set: {
              status: d.action === "suspend" ? "SUSPENDED" : "UNPUBLISHED",
            },
            $inc: { publicationRevision: 1 },
          },
        );
        if (!write.matchedCount) throw stale();
        meta.tenantId = String(site.tenantId);
        meta.pharmacyId = String(site.pharmacyId);
      } else {
        if (d.current !== "ACTIVE" && d.current !== "SUSPENDED")
          throw new BadRequestException();
        const filter = { _id: id, status: d.current };
        const status = d.action === "activate" ? "ACTIVE" : "SUSPENDED";
        if (
          d.action === "restore" ||
          (d.action === "revoke" ? kind !== "users" : d.current === status)
        )
          throw new BadRequestException();
        if (kind === "users") {
          if (id === actor.id && d.action === "suspend")
            throw new ForbiddenException();
          const user = await this.db.users
            .findOne(filter)
            .select("platformRole");
          if (!user) throw stale();
          if (
            d.action === "suspend" &&
            user.platformRole === "SUPER_ADMIN" &&
            !(await this.db.users.exists({
              _id: { $ne: id },
              platformRole: "SUPER_ADMIN",
              status: "ACTIVE",
              emailVerifiedAt: { $ne: null },
            }))
          )
            throw new ForbiddenException();
          const write = await this.db.users.updateOne(
            filter,
            d.action === "revoke"
              ? { $currentDate: { updatedAt: true } }
              : { $set: { status } },
            { timestamps: d.action !== "revoke" },
          );
          if (!write.matchedCount) throw stale();
          if (d.action !== "activate") {
            await this.db.sessions.updateMany(
              { userId: id, revokedAt: null },
              { $set: { revokedAt: new Date() } },
            );
            if (d.action === "suspend")
              await this.db.resets.updateMany(
                { userId: id, usedAt: null },
                { $set: { usedAt: new Date() } },
              );
          }
        } else if (kind === "tenants") {
          if (
            !(await this.db.tenants.updateOne(filter, { $set: { status } }))
              .matchedCount
          )
            throw stale();
          meta.tenantId = id;
        } else {
          const p = await this.db.pharmacies
            .findOneAndUpdate(filter, { $set: { status } })
            .select("tenantId");
          if (!p) throw stale();
          meta.tenantId = String(p.tenantId);
          meta.pharmacyId = id;
        }
      }
      const record = await this.db.logs.create({
        ...meta,
        userId: actor.id,
        event: ("ADMIN_" + kind + "_" + d.action).toUpperCase(),
        resourceType: kind,
        resourceId: id,
        reason: d.reason,
        fields: [d.current],
      });
      if (kind === "websites" && meta.tenantId && meta.pharmacyId)
        await notifyEvent(
          this.db,
          { tenantId: meta.tenantId, pharmacyId: meta.pharmacyId },
          record.event,
          String(record._id),
        );
      return { ok: true };
    });
  }
  async revise(actor: Identity, id: string, input: Revision) {
    try {
      return await this.db.connection.transaction(async () => {
        await this.authorize(actor);
        const old = await this.db.complianceRules.findById(id).lean();
        const baseline = defaults.find((r) => r.ruleCode === old?.ruleCode);
        if (
          !old ||
          !baseline ||
          old.evaluatorKey !== baseline.evaluatorKey ||
          old.version !== input.version ||
          (await this.db.complianceRules.exists({
            ruleCode: old.ruleCode,
            version: { $gt: old.version },
          }))
        )
          throw stale();
        const mandatory =
          baseline.severity === "CRITICAL" ||
          baseline.ruleCode === "WEB_BUSINESS";
        if (
          input.applicablePharmacyTypes.some(
            (t) => !baseline.applicablePharmacyTypes.includes(t),
          ) ||
          (mandatory &&
            (!input.isActive ||
              input.applicablePharmacyTypes.length !==
                baseline.applicablePharmacyTypes.length ||
              (baseline.severity === "CRITICAL" &&
                input.severity !== "CRITICAL")))
        )
          throw new BadRequestException();
        const next = await this.db.complianceRules.create({
          ruleCode: old.ruleCode,
          name: old.name,
          category: old.category,
          evaluatorKey: old.evaluatorKey,
          configuration: old.configuration,
          remediation: old.remediation,
          requirementType: "INTERNAL",
          version: old.version + 1,
          severity: input.severity,
          description: input.description,
          weight: input.weight,
          isActive: input.isActive,
          applicablePharmacyTypes: input.applicablePharmacyTypes,
        });
        await this.db.logs.create({
          userId: actor.id,
          event: "ADMIN_RULE_REVISED",
          resourceType: "compliance_rules",
          resourceId: next._id,
          fields: [old.ruleCode, String(next.version)],
          reason: input.reason,
        });
        return { version: next.version };
      });
    } catch (e) {
      if (e instanceof Error && "code" in e && e.code === 11000)
        throw new ConflictException();
      throw e;
    }
  }
}
