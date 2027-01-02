import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  HttpException,
} from "@nestjs/common";
import { Types } from "mongoose";
import { z } from "zod";
import { Store } from "../auth/store";
import { Mail } from "../mail/mail";
import { RedisService } from "../redis/redis";
import { ConfigService } from "@nestjs/config";
import { digest, random } from "../common/utilities/tokens";
import {
  InputError,
  parse,
  audit,
  objectId,
  stale,
  pharmacy,
  type Owner,
} from "../management/scope";
import { scopeIds } from "../inventory/queries";
import { policy } from "./schema";
const version = z.int().nonnegative();
const expected = z.strictObject({ revision: version });
const page = z.strictObject({
  q: z.string().trim().max(90).default(""),
  status: z
    .enum(["ACTIVE", "INACTIVE", "PENDING", "EXPIRED", "REVOKED", "ACCEPTED"])
    .optional(),
  role: z.enum(["STAFF", "PHARMACIST", "PHARMACY_OWNER"]).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
const revision = (n: number) =>
  n ? { revision: n } : { revision: { $in: [0, null] } };
const pending = () => ({
  status: "PENDING" as const,
  expiresAt: { $gt: new Date() },
});
const safe =
  "email role permissions status expiresAt createdAt revision delivery";
@Injectable()
export class Staff {
  constructor(
    private db: Store,
    private mail: Mail,
    private redis: RedisService,
    private config: ConfigService,
  ) {}
  async list(o: Owner, input: unknown, invites = false, id?: string) {
    const q = parse(page, input),
      pattern = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const filter = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.role ? { role: q.role } : {}),
    };
    const skip = (q.page - 1) * 12;
    if (invites) {
      await this.expire(o);
      const match = {
        ...o.scope,
        ...(q.status
          ? {
              status: parse(
                z.enum(["PENDING", "EXPIRED", "REVOKED", "ACCEPTED"]),
                q.status,
              ),
            }
          : {}),
        ...(q.role
          ? { role: parse(z.enum(["STAFF", "PHARMACIST"]), q.role) }
          : {}),
        ...(q.q ? { email: pattern } : {}),
      };
      const [items, total] = await Promise.all([
        this.db.invitations
          .find(match)
          .select(safe)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(12)
          .lean(),
        this.db.invitations.countDocuments(match),
      ]);
      return { items, total };
    }
    const scope = scopeIds(o.scope);
    const [result] = await this.db.memberships.aggregate<{
      items: Record<string, unknown>[];
      count: { n: number }[];
    }>([
      {
        $match: {
          tenantId: scope.tenantId,
          $or: [{ role: "PHARMACY_OWNER" }, { pharmacyId: scope.pharmacyId }],
          ...filter,
          ...(id ? { _id: new Types.ObjectId(objectId(id)) } : {}),
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [{ $project: { email: 1, fullName: 1, platformRole: 1 } }],
          as: "user",
        },
      },
      { $unwind: "$user" },
      ...(q.q
        ? [
            {
              $match: {
                $or: [{ "user.email": pattern }, { "user.fullName": pattern }],
              },
            },
          ]
        : []),
      {
        $facet: {
          items: [
            { $sort: { createdAt: 1, _id: 1 } },
            { $skip: skip },
            { $limit: 12 },
            {
              $project: {
                protected: { $ne: ["$user.platformRole", "USER"] },
                email: "$user.email",
                fullName: "$user.fullName",
                createdAt: { $ifNull: ["$joinedAt", "$createdAt"] },
                lastActiveAt: 1,
                status: 1,
                role: 1,
                permissions: 1,
                revision: { $ifNull: ["$revision", 0] },
              },
            },
          ],
          count: [{ $count: "n" }],
        },
      },
    ]);
    if (id && !result.items.length) throw new NotFoundException();
    return { items: result.items, total: result.count[0]?.n ?? 0 };
  }
  private deliveryEnabled() {
    const provider =
      this.config.getOrThrow<import("../config/security").Settings>(
        "security",
      ).emailjs;
    return !provider || provider.staffInvitations;
  }
  async summary(o: Owner) {
    const [members, pendingCount] = await Promise.all([
      this.db.memberships.aggregate<{
        _id: string;
        total: number;
        active: number;
      }>([
        {
          $match: {
            tenantId: scopeIds(o.scope).tenantId,
            $or: [
              { role: "PHARMACY_OWNER" },
              { pharmacyId: scopeIds(o.scope).pharmacyId },
            ],
          },
        },
        {
          $group: {
            _id: "$role",
            total: { $sum: 1 },
            active: { $sum: { $cond: [{ $eq: ["$status", "ACTIVE"] }, 1, 0] } },
          },
        },
      ]),
      this.db.invitations.countDocuments({ ...o.scope, ...pending() }),
    ]);
    return {
      deliveryEnabled: this.deliveryEnabled(),
      total: members.reduce((sum, m) => sum + m.total, 0),
      active: members.reduce((sum, m) => sum + m.active, 0),
      pending: pendingCount,
      roles: ["PHARMACY_OWNER", "PHARMACIST", "STAFF"].map((role) => ({
        name: role,
        value: members.find((m) => m._id === role)?.total ?? 0,
      })),
    };
  }
  private expire(o: Owner) {
    return this.db.invitations.updateMany(
      { ...o.scope, status: "PENDING", expiresAt: { $lte: new Date() } },
      {
        $set: { status: "EXPIRED" },
        $unset: { tokenHash: 1 },
        $inc: { revision: 1 },
      },
    );
  }
  async change(
    o: Owner,
    id: string,
    input: unknown,
    action: "edit" | "suspend" | "reactivate" | "remove",
  ) {
    const { revision: n, ...rest } = parse(
      z.strictObject({
        revision: version,
        role: z.string().optional(),
        permissions: z.array(z.string()).optional(),
      }),
      input,
    );
    if (action !== "edit") parse(expected, input);
    const patch =
      action === "edit"
        ? parse(policy, rest)
        : {
            status:
              action !== "reactivate"
                ? ("INACTIVE" as const)
                : ("ACTIVE" as const),
          };
    return this.db.connection.transaction(async () => {
      const match = {
        ...o.scope,
        _id: objectId(id),
        role: { $in: ["PHARMACIST" as const, "STAFF" as const] },
        userId: { $ne: o.userId },
        ...revision(n),
        ...(action === "suspend" || action === "remove"
          ? { status: "ACTIVE" as const }
          : action === "reactivate"
            ? { status: "INACTIVE" as const }
            : {}),
      };
      const row = await this.db.memberships.findOne(match).lean();
      if (!row) throw stale();
      if (
        !(await this.db.users.exists({
          _id: row.userId,
          platformRole: "USER",
          ...(action === "reactivate"
            ? { status: "ACTIVE", emailVerifiedAt: { $ne: null } }
            : {}),
        }))
      )
        throw new InputError(
          "staff",
          "Check account status and eligibility before changing access.",
          409,
        );
      if (action === "reactivate") {
        const valid = parse(policy, {
          role: row.role,
          permissions: row.permissions ?? [],
        });
        if (valid.permissions.some((cap) => !row.permissions?.includes(cap)))
          throw new InputError(
            "permissions",
            "Review and save permissions before restoring access.",
            409,
          );
      }
      if (
        !(
          await this.db.memberships.updateOne(match, {
            $set: {
              ...patch,
              ...(action === "edit" ? {} : { reauthenticateAfter: new Date() }),
            },
            $inc: { revision: 1 },
          })
        ).matchedCount
      )
        throw stale();
      await audit(
        this.db,
        o,
        "STAFF_" + action.toUpperCase(),
        "membership",
        id,
        Object.keys(patch),
      );
      return { ok: true };
    });
  }
  async revoke(o: Owner, id: string, input: unknown) {
    const q = parse(expected, input);
    return this.db.connection.transaction(async () => {
      const row = await this.db.invitations.findOneAndUpdate(
        { ...o.scope, _id: objectId(id), ...pending(), revision: q.revision },
        {
          $set: { status: "REVOKED" },
          $unset: { tokenHash: 1 },
          $inc: { revision: 1 },
        },
      );
      if (!row) throw stale();
      await audit(this.db, o, "STAFF_REVOKED", "invitation", id);
      return { ok: true };
    });
  }
  async send(o: Owner, input: unknown, id?: string) {
    if (!this.deliveryEnabled())
      throw new HttpException(
        "Shared verification template is not enabled for invitations",
        503,
      );
    const token = random(),
      tokenHash = digest(token),
      expiresAt = new Date(Date.now() + 86400000);
    const key =
      "pharmora:" + this.config.get("DB_NAME") + ":staff:" + o.scope.pharmacyId;
    if (!(await this.redis.limit(key, 10)))
      throw new HttpException("Rate limit", 429);
    await this.expire(o);
    const prior = id
      ? await this.db.invitations
          .findOne({
            ...o.scope,
            _id: objectId(id),
            revision: parse(expected, input).revision,
            ...pending(),
          })
          .lean()
      : null;
    if (id && !prior) throw stale();
    const data = prior
      ? { email: prior.email, role: prior.role, permissions: prior.permissions }
      : parse(
          z
            .strictObject({
              email: z.string().trim().toLowerCase().email().max(254),
              role: z.string(),
              permissions: z.array(z.string()),
            })
            .transform(({ email, ...rest }) => ({
              email,
              ...parse(policy, rest),
            })),
          input,
        );
    if (!(await this.redis.limit(key + ":" + digest(data.email), 3)))
      throw new HttpException("Rate limit", 429);
    const target = await this.db.users.exists({ email: data.email });
    if (target) {
      const member = await this.db.memberships
        .findOne({ tenantId: o.scope.tenantId, userId: target._id })
        .select("pharmacyId role");
      if (member) {
        if (
          String(member.pharmacyId) === o.scope.pharmacyId ||
          member.role === "PHARMACY_OWNER"
        )
          throw new InputError(
            "email",
            "Already a member.",
            409,
            "DUPLICATE_MEMBER",
            member.id,
          );
        throw new ConflictException();
      }
    }
    const row = await this.db.connection
      .transaction(async () => {
        const invite = prior
          ? await this.db.invitations.findOneAndUpdate(
              {
                ...o.scope,
                _id: prior._id,
                ...pending(),
                revision: prior.revision,
              },
              {
                $set: { tokenHash, expiresAt, delivery: "SENDING" },
                $inc: { revision: 1 },
              },
              { returnDocument: "after" },
            )
          : await this.db.invitations.create({
              ...o.scope,
              ...data,
              issuedBy: o.userId,
              tokenHash,
              expiresAt,
            });
        if (!invite) throw stale();
        await audit(
          this.db,
          o,
          id ? "STAFF_RESENT" : "STAFF_INVITED",
          "invitation",
          invite.id,
        );
        return invite;
      })
      .catch((e: unknown) => {
        if (e instanceof Error && "code" in e && e.code === 11000)
          throw new InputError(
            "email",
            "An invitation already exists.",
            409,
            "DUPLICATE_INVITE",
          );
        throw e;
      });
    const sent = await this.mail.send(
      { email: data.email, fullName: "Pharmacy team member" },
      "account/invitation",
      token,
    );
    await this.db.invitations.updateOne(
      { ...o.scope, _id: row._id, tokenHash },
      { $set: { delivery: sent ? "SENT" : "FAILED" } },
    );
    if (!sent) throw new HttpException("Delivery failed", 503);
    return { ok: true };
  }
  async accept(userId: string, input: unknown) {
    if (
      !(await this.redis.limit(
        "pharmora:" + this.config.get("DB_NAME") + ":accept:" + userId,
        12,
      ))
    )
      throw new HttpException("Rate limit", 429);
    const { token } = parse(
      z.strictObject({ token: z.string().regex(/^[\w-]{43}$/) }),
      input,
    );
    return this.db.connection.transaction(async () => {
      const user = await this.db.users
        .findOne({
          _id: userId,
          status: "ACTIVE",
          platformRole: "USER",
          emailVerifiedAt: { $ne: null },
        })
        .select("email");
      if (!user) throw new ForbiddenException();
      const row = await this.db.invitations.findOneAndUpdate(
        { tokenHash: digest(token), email: user.email, ...pending() },
        {
          $set: { status: "ACCEPTED" },
          $unset: { tokenHash: 1 },
          $inc: { revision: 1 },
        },
      );
      if (!row) throw new ForbiddenException();
      const scope = {
          tenantId: String(row.tenantId),
          pharmacyId: String(row.pharmacyId),
        },
        o = { scope, userId };
      const p = await this.db.pharmacies
        .findOne(pharmacy(o))
        .select("adminCode");
      if (
        !p ||
        !(await this.db.tenants.exists({
          _id: scope.tenantId,
          status: "ACTIVE",
        })) ||
        !(await this.db.memberships.exists({
          userId: row.issuedBy,
          tenantId: scope.tenantId,
          status: "ACTIVE",
          role: "PHARMACY_OWNER",
        }))
      )
        throw new ForbiddenException();
      if (
        await this.db.memberships.exists({ userId, tenantId: scope.tenantId })
      )
        throw new ConflictException();
      const grants = parse(policy, {
        role: row.role,
        permissions: row.permissions,
      });
      const member = await this.db.memberships.create({
        ...scope,
        userId,
        ...grants,
        status: "ACTIVE",
        joinedAt: new Date(),
      });
      await audit(this.db, o, "STAFF_ACCEPTED", "membership", member.id);
      return { adminCode: p.adminCode };
    });
  }
}
