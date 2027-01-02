import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { clock, recentActivity, sessionScope } from "./idle";
import { Types } from "mongoose";
import { verify } from "@node-rs/argon2";
import jwt from "jsonwebtoken";
import type { Request, Response } from "express";
import { parseCookie } from "cookie";
import { Pharmacies } from "../pharmacies/module";
import { Store } from "./store";
import { Mail } from "../mail/mail";
import { random, password, digest } from "../common/utilities/tokens";
import type { Settings } from "../config/security";
import type { Identity } from "../common/types/auth";
import type { Register, Login, Reset, Change, ProfileDto } from "./dto";
const future = (seconds: number) => new Date(Date.now() + seconds * 1000);
const active = { status: "ACTIVE" as const, emailVerifiedAt: { $ne: null } };
const live = () => ({ revokedAt: null, expiresAt: { $gt: new Date() } });
@Injectable()
export class AuthService {
  private settings: Settings;
  private dummy: Promise<string>;
  constructor(
    private db: Store,
    private pharmacies: Pharmacies,
    private mail: Mail,
    config: ConfigService,
  ) {
    this.settings = config.getOrThrow("security");
    const fake = random();
    this.dummy = password(fake, 12, fake);
  }
  async profile(id: string, authenticatedAt?: Date): Promise<ProfileDto> {
    const u = await this.db.users.findOne({ _id: id, ...active });
    if (!u) throw new UnauthorizedException();
    return {
      id: u.id,
      ...(u.platformRole === "SUPER_ADMIN"
        ? {
            platformDestination:
              "/" + this.settings.platformCode + "/super-admin",
          }
        : {}),
      pharmacies: await this.pharmacies.list(id, authenticatedAt),
      fullName: u.fullName,
      email: u.email,
      phoneNumber: u.phoneNumber,
      platformRole: u.platformRole,
      onboardingStatus: u.onboardingStatus,
      emailVerifiedAt: u.emailVerifiedAt,
    };
  }
  async register(d: Register, admin = false) {
    const passwordHash = await password(
      d.password,
      this.settings.min,
      d.confirmPassword,
    );
    const token = random();
    let recipient: { email: string; fullName: string };
    try {
      recipient = await this.db.connection.transaction(async () => {
        const u = await this.db.users.create({
          fullName: d.fullName,
          email: d.email,
          phoneNumber: d.phoneNumber,
          passwordHash,
          platformRole: admin ? "SUPER_ADMIN" : "USER",
          emailVerifiedAt: admin ? new Date() : null,
        });
        if (!admin)
          await this.db.verifications.create({
            userId: u._id,
            tokenHash: digest(token),
            expiresAt: future(this.settings.verify),
          });
        await this.db.log(
          admin ? "SUPER_ADMIN_PROVISIONED" : "REGISTERED",
          u.id,
        );
        return { email: u.email, fullName: u.fullName };
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      if (admin) throw new ConflictException();
      return;
    }
    if (!admin) await this.mail.send(recipient, "verify-email", token);
  }
  async issue(email: string, reset: boolean) {
    const user = await this.db.users.findOne({
      email,
      status: "ACTIVE",
      emailVerifiedAt: reset ? { $ne: null } : null,
    });
    if (!user) return;
    const token = random(),
      model = reset ? this.db.resets : this.db.verifications;
    await model.updateOne(
      { userId: user._id },
      {
        tokenHash: digest(token),
        usedAt: null,
        expiresAt: future(reset ? this.settings.reset : this.settings.verify),
      },
      { upsert: true },
    );
    await this.mail.send(
      { email: user.email, fullName: user.fullName },
      reset ? "reset-password" : "verify-email",
      token,
    );
  }
  async verifyEmail(token: string) {
    await this.db.connection.transaction(async () => {
      const t = await this.db.verifications.findOneAndUpdate(
        {
          tokenHash: digest(token),
          usedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { usedAt: new Date() },
      );
      if (!t) throw new BadRequestException();
      const u = await this.db.users.findOneAndUpdate(
        { _id: t.userId, status: "ACTIVE", emailVerifiedAt: null },
        { emailVerifiedAt: new Date() },
      );
      if (!u) throw new BadRequestException();
      await this.db.log("EMAIL_VERIFIED", u.id);
    });
  }
  private cookie(res: Response, name: string, value: string, ms: number) {
    res.cookie(name, value, {
      maxAge: ms,
      httpOnly: true,
      secure: this.settings.secure,
      sameSite: "lax",
      path: name === "pr" ? "/api/v1/auth" : "/api/v1",
    });
  }
  clear(res: Response) {
    this.cookie(res, "pa", "", 0);
    this.cookie(res, "pr", "", 0);
  }
  private async session(
    userId: string,
    r: Request,
    family = random(),
    expiresAt = future(this.settings.refresh),
    lastActivityAt = new Date(),
    authenticatedAt = new Date(),
  ) {
    const raw = random();
    const session = await this.db.sessions.create({
      userId,
      tokenHash: digest(raw),
      sessionFamilyId: family,
      authenticatedAt,
      lastActivityAt,
      expiresAt,
      userAgent: (r.get("user-agent") || "")
        .replace(/[^a-zA-Z0-9 ._()/;-]/g, "")
        .slice(0, 160),
    });
    return {
      raw,
      sid: session.id as string,
      userId,
      expiresAt,
      authenticatedAt,
    };
  }
  private set(
    res: Response,
    t: { raw: string; sid: string; userId: string; expiresAt: Date },
  ) {
    const s = this.settings;
    const access = jwt.sign({ sid: t.sid }, s.secret, {
      algorithm: "HS256",
      subject: t.userId,
      issuer: s.issuer,
      audience: s.audience,
      expiresIn: s.access,
    });
    this.cookie(res, "pa", access, s.access * 1000);
    this.cookie(
      res,
      "pr",
      t.raw,
      Math.max(0, t.expiresAt.getTime() - Date.now()),
    );
  }
  async login(d: Login, r: Request, res: Response) {
    const u = await this.db.users
      .findOne({ email: d.email })
      .select("+passwordHash");
    const ok = await verify(u?.passwordHash ?? (await this.dummy), d.password);
    if (!u || !ok || !u.emailVerifiedAt || u.status !== "ACTIVE") {
      if (u) await this.db.log("LOGIN_FAILED", u.id);
      if (u?.passwordHash && ok && u.status === "ACTIVE" && !u.emailVerifiedAt)
        res.setHeader("X-Pharmora-Action", "verify-email");
      throw new UnauthorizedException();
    }
    const t = await this.db.connection.transaction(async () => {
      const account = await this.db.users.findOneAndUpdate(
        { _id: u._id, ...active, passwordHash: u.passwordHash },
        { lastLoginAt: new Date() },
      );
      if (!account) throw new UnauthorizedException();
      const result = await this.session(u.id, r);
      await this.db.log("LOGIN", u.id);
      return result;
    });
    this.set(res, t);
    return this.profile(u.id, t.authenticatedAt);
  }
  async refresh(r: Request, res: Response) {
    const raw = parseCookie(r.headers.cookie || "").pr;
    if (!raw || !/^[A-Za-z0-9_-]{43}$/.test(raw))
      throw new UnauthorizedException();
    const result = await this.db.connection.transaction(async () => {
      const old = await this.db.sessions.findOne({
        tokenHash: digest(raw),
        expiresAt: { $gt: new Date() },
      });
      if (!old) return null;
      if (
        r.get("x-session-scope") &&
        r.get("x-session-scope") !== sessionScope(old.sessionFamilyId)
      )
        throw new ConflictException();
      const id = old.userId.toString();
      if (old.revokedAt) {
        if (old.replacedBySessionId) {
          await this.db.sessions.updateMany(
            {
              userId: old.userId,
              sessionFamilyId: old.sessionFamilyId,
              revokedAt: null,
            },
            { revokedAt: new Date() },
          );
          await this.db.log("REFRESH_REUSE", id);
        }
        return null;
      }
      if (clock(old).deadline <= Date.now()) {
        old.revokedAt = new Date();
        await old.save();
        res.setHeader("X-Pharmora-Idle", "expired");
        return null;
      }
      if (!(await this.db.users.exists({ _id: old.userId, ...active })))
        return null;
      const next = await this.session(
        id,
        r,
        old.sessionFamilyId,
        old.expiresAt,
        old.lastActivityAt ?? old.createdAt,
        old.authenticatedAt ?? new Date(0),
      );
      old.revokedAt = new Date();
      old.replacedBySessionId = new Types.ObjectId(next.sid);
      await old.save();
      return next;
    });
    if (!result) {
      this.clear(res);
      throw new UnauthorizedException();
    }
    this.set(res, result);
  }
  async activity(i: Identity) {
    const now = new Date();
    const row = await this.db.sessions
      .findOneAndUpdate(
        {
          _id: i.sessionId,
          userId: i.id,
          ...live(),
          ...recentActivity(now.getTime()),
        },
        { $max: { lastActivityAt: now } },
        { returnDocument: "after" },
      )
      .select("sessionFamilyId lastActivityAt createdAt expiresAt")
      .lean();
    if (!row) throw new UnauthorizedException();
    return clock(row);
  }
  async sessions(i: Identity) {
    return (
      await this.db.sessions
        .find({ userId: i.id, ...live(), ...recentActivity() })
        .select("userAgent createdAt expiresAt")
        .sort({ createdAt: -1 })
    ).map((s) => ({
      id: s.id,
      current: s.id === i.sessionId,
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
    }));
  }
  async revoke(i: Identity, id?: string, event = "SESSION_REVOKED") {
    if (id && !/^[a-f\d]{24}$/.test(id)) throw new NotFoundException();
    await this.db.connection.transaction(async () => {
      // A refresh can replace the selected session while logout is in flight.
      const selected = id
        ? await this.db.sessions
            .findOne({ _id: id, userId: i.id, expiresAt: { $gt: new Date() } })
            .select("sessionFamilyId")
            .lean()
        : null;
      if (id && !selected?.sessionFamilyId) throw new NotFoundException();
      const result = await this.db.sessions.updateMany(
        {
          userId: i.id,
          ...live(),
          ...(selected ? { sessionFamilyId: selected.sessionFamilyId } : {}),
        },
        { revokedAt: new Date() },
      );
      if (id && !result.matchedCount) throw new NotFoundException();
      await this.db.log(event, i.id);
    });
  }
  async activate(id: string) {
    await this.db.connection.transaction(async () => {
      if (!(await this.db.users.findByIdAndUpdate(id, { status: "ACTIVE" })))
        throw new NotFoundException();
      await this.db.log("ACTIVATED", id);
    });
  }
  async suspend(id: string) {
    await this.db.connection.transaction(async () => {
      if (!(await this.db.users.findByIdAndUpdate(id, { status: "SUSPENDED" })))
        throw new NotFoundException();
      await this.invalidate(id);
      await this.db.log("SUSPENDED", id);
    });
  }
  private async invalidate(id: string) {
    await this.db.sessions.updateMany(
      { userId: id, revokedAt: null },
      { revokedAt: new Date() },
    );
    await this.db.resets.updateMany(
      { userId: id, usedAt: null },
      { usedAt: new Date() },
    );
    await this.db.log("SESSIONS_REVOKED", id);
  }
  async change(d: Change | Reset, i?: Identity) {
    const previous = i
      ? await this.db.users.findById(i.id).select("+passwordHash")
      : null;
    if (
      "currentPassword" in d &&
      (!previous || !(await verify(previous.passwordHash, d.currentPassword)))
    )
      throw new BadRequestException();
    const passwordHash = await password(
      d.password,
      this.settings.min,
      d.confirmPassword,
    );
    await this.db.connection.transaction(async () => {
      const token =
        "token" in d
          ? await this.db.resets.findOneAndUpdate(
              {
                tokenHash: digest(d.token),
                usedAt: null,
                expiresAt: { $gt: new Date() },
              },
              { usedAt: new Date() },
            )
          : null;
      if (!previous && !token) throw new BadRequestException();
      const user = await this.db.users.findOneAndUpdate(
        {
          _id: previous?._id ?? token?.userId,
          ...active,
          ...(previous ? { passwordHash: previous.passwordHash } : {}),
        },
        { passwordHash, passwordChangedAt: new Date() },
      );
      if (!user) throw new BadRequestException();
      await this.invalidate(user.id);
      await this.db.log(
        previous ? "PASSWORD_CHANGED" : "PASSWORD_RESET",
        user.id,
      );
    });
  }
}
