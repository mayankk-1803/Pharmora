import { clock, idleMs } from "../../auth/idle";
import { permissions } from "../../workspace/schema";
import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  HttpException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { parseCookie } from "cookie";
import jwt from "jsonwebtoken";
import { Store } from "../../auth/store";
import { RedisService } from "../../redis/redis";
import { digest } from "../utilities/tokens";
import type { AuthRequest, Platform, Tenant } from "../types/auth";
import type { Settings } from "../../config/security";
const req = (c: ExecutionContext) => c.switchToHttp().getRequest<AuthRequest>();
function meta<T>(r: Reflector, key: string, c: ExecutionContext) {
  return r.getAllAndOverride<T>(key, [c.getHandler(), c.getClass()]);
}
function unsafeInput(value: unknown, depth = 0): boolean {
  if (depth > 24) return true;
  if (value === null || typeof value !== "object") return false;
  return Object.entries(value).some(
    ([k, v]) =>
      k.startsWith("$") ||
      k.includes(".") ||
      ["__proto__", "constructor", "prototype"].includes(k) ||
      unsafeInput(v, depth + 1),
  );
}
@Injectable()
export class JwtAuthGuard {
  constructor(
    private reflector: Reflector,
    private store: Store,
    private config: ConfigService,
    private redis: RedisService,
  ) {}
  async canActivate(c: ExecutionContext) {
    const r = req(c),
      s = this.config.getOrThrow<Settings>("security");
    if (unsafeInput(r.query) || unsafeInput(r.body))
      throw new HttpException("Invalid input", 400);
    if (!["GET", "HEAD", "OPTIONS"].includes(r.method)) {
      if (
        r.headers["sec-fetch-site"] === "cross-site" ||
        r.headers.origin !== s.origin ||
        r.headers["x-pharmora"] !== "1"
      )
        throw new ForbiddenException();
      const action = c.getHandler().name;
      const prefix =
        "pharmora:" + this.config.get("DB_NAME") + ":" + action + ":";
      if (!(await this.redis.limit(prefix + digest(r.ip || "local"), 60)))
        throw new HttpException("Rate limit", 429);
      if (
        typeof r.body?.email === "string" &&
        !(await this.redis.limit(
          prefix + digest(r.body.email.trim().toLowerCase()),
          ["forgot", "resend"].includes(action) ? 3 : 8,
        ))
      )
        throw new HttpException("Rate limit", 429);
    }
    if (meta<boolean>(this.reflector, "public", c)) return true;
    let claims;
    try {
      claims = jwt.verify(
        parseCookie(r.headers.cookie || "").pa || "",
        s.secret,
        { issuer: s.issuer, audience: s.audience, algorithms: ["HS256"] },
      );
    } catch {
      throw new UnauthorizedException();
    }
    if (
      typeof claims === "string" ||
      !claims.exp ||
      typeof claims.sub !== "string" ||
      !/^[a-f0-9]{24}$/.test(claims.sub) ||
      typeof claims.sid !== "string" ||
      !/^[a-f0-9]{24}$/.test(claims.sid) ||
      typeof claims.iat !== "number" ||
      claims.exp <= claims.iat ||
      claims.exp - claims.iat > s.access
    )
      throw new UnauthorizedException();
    const [session, user] = await Promise.all([
      this.store.sessions
        .findOne({
          _id: claims.sid,
          userId: claims.sub,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        })
        .select(
          "authenticatedAt sessionFamilyId lastActivityAt createdAt expiresAt",
        )
        .lean(),
      this.store.users
        .findOne({
          _id: claims.sub,
          status: "ACTIVE",
          emailVerifiedAt: { $ne: null },
        })
        .select("platformRole"),
    ]);
    if (!session || !user) throw new UnauthorizedException();
    const idle = clock(session);
    if (
      r.headers["x-session-scope"] &&
      r.headers["x-session-scope"] !== idle.scope
    ) {
      c.switchToHttp().getResponse().setHeader("X-Session-Changed", "1");
      throw new HttpException("Session changed", 409);
    }
    if (idle.deadline <= idle.now) {
      await this.store.sessions.updateOne(
        {
          _id: session._id,
          revokedAt: null,
          $expr: {
            $lte: [
              { $ifNull: ["$lastActivityAt", "$createdAt"] },
              new Date(idle.now - idleMs),
            ],
          },
        },
        { $set: { revokedAt: new Date() } },
      );
      c.switchToHttp().getResponse().setHeader("X-Pharmora-Idle", "expired");
      throw new UnauthorizedException();
    }
    if (r.headers["x-profile"] && r.headers["x-profile"] !== user.id)
      throw new ForbiddenException();
    r.identity = {
      authenticatedAt: session.authenticatedAt ?? undefined,
      idle,
      id: user.id,
      platformRole: user.platformRole,
      sessionId: claims.sid,
    };
    return true;
  }
}
@Injectable()
export class PlatformRolesGuard {
  constructor(private reflector: Reflector) {}
  canActivate(c: ExecutionContext) {
    return (
      meta<Platform[]>(this.reflector, "platform", c)?.includes(
        req(c).identity?.platformRole,
      ) ?? true
    );
  }
}
@Injectable()
export class TenantMembershipGuard {
  constructor(
    private reflector: Reflector,
    private store: Store,
  ) {}
  async canActivate(c: ExecutionContext) {
    const r = req(c);
    let tenantId = r.params.tenantId;
    const code = r.params.adminCode;
    if (code !== undefined) {
      if (typeof code !== "string" || !/^[1-9]\d{5}$/.test(code)) return false;
      const pharmacy = await this.store.pharmacies
        .findOne({ adminCode: code, status: "ACTIVE" })
        .select("tenantId");
      if (
        !pharmacy ||
        (tenantId !== undefined && tenantId !== pharmacy.tenantId.toString())
      )
        return false;
      tenantId = pharmacy.tenantId.toString();
      r.authorizedTenantId = tenantId;
      r.authorizedPharmacyId = pharmacy.id;
    }
    if (!meta<Tenant[]>(this.reflector, "tenant", c) && tenantId === undefined)
      return true;
    if (
      !r.identity ||
      typeof tenantId !== "string" ||
      !/^[a-f\d]{24}$/i.test(tenantId)
    )
      return false;
    const m = await this.store.memberships.findOne({
      userId: r.identity.id,
      tenantId,
      status: "ACTIVE",
    });
    if (
      !m ||
      (m.reauthenticateAfter &&
        (!r.identity.authenticatedAt ||
          r.identity.authenticatedAt <= m.reauthenticateAfter)) ||
      !(await this.store.tenants.exists({ _id: tenantId, status: "ACTIVE" }))
    )
      return false;
    if (
      m.role !== "PHARMACY_OWNER" &&
      (!r.authorizedPharmacyId ||
        String(m.pharmacyId) !== r.authorizedPharmacyId)
    )
      return false;
    r.grants = permissions(m.role, m.permissions ?? []);
    r.tenantRole = m.role;
    return true;
  }
}
@Injectable()
export class TenantRolesGuard {
  constructor(private reflector: Reflector) {}
  canActivate(c: ExecutionContext) {
    const roles = meta<Tenant[]>(this.reflector, "tenant", c),
      role = req(c).tenantRole;
    if (role && role !== "PHARMACY_OWNER") {
      const need = meta<string>(this.reflector, "capability", c);
      return (
        !!need && (need === "dashboard" || !!req(c).grants?.includes(need))
      );
    }
    return !roles || (!!role && roles.includes(role));
  }
}
