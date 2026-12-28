import { spawnSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { Types } from "mongoose";
import jwt from "jsonwebtoken";
import { fixture } from "./fixture";
import { random } from "../src/common/utilities/tokens";
import { ConfigService } from "@nestjs/config";
import type { Settings } from "../src/config/security";
import type { Response } from "supertest";
function cookies(r: Response) {
  return (r.headers["set-cookie"] as unknown as string[])
    .map((x) => x.split(";")[0])
    .join("; ");
}
test("Pharmora authentication", async (t) => {
  const { app, db, mail, auth, email, admin, cleanup } = await fixture();
  t.after(cleanup);
  const c = app.get(ConfigService).getOrThrow<Settings>("security");
  const http = request(app.getHttpServer()),
    base = "/api/v1/auth/";
  const post = (path: string, data: object = {}, cookie = "") =>
    http
      .post(base + path)
      .set("Origin", c.origin)
      .set("X-Pharmora", "1")
      .set("Cookie", cookie)
      .send(data);
  const get = (path: string, cookie = "") =>
    http.get(base + path).set("Cookie", cookie);
  const pwd = random(),
    newPwd = random(),
    login = { email, password: pwd },
    user = { ...login, confirmPassword: pwd, fullName: "Test Owner" };
  const link = () => mail.inbox.get(email)?.split("#").pop();
  const signin = async () => cookies(await post("login", login).expect(200));
  await t.test("CSRF origin and header required", async () => {
    await http
      .post(base + "register")
      .send(user)
      .expect(403);
    await http
      .post(base + "register")
      .set("X-Pharmora", "1")
      .set("Origin", "https://invalid.example")
      .send(user)
      .expect(403);
  });
  await t.test("malformed input and object injection rejected", async () => {
    await post("register", { ...user, email: { $ne: null } }).expect(400);
  });
  await t.test("no public role assignment", async () => {
    await post("register", { ...user, platformRole: "SUPER_ADMIN" }).expect(
      400,
    );
  });
  await t.test("password policy and confirmation", async () => {
    await post("register", {
      ...user,
      password: "a",
      confirmPassword: "a",
    }).expect(400);
    await post("register", { ...user, confirmPassword: newPwd }).expect(400);
  });
  await t.test("register and deliver verification", async () => {
    await post("register", user).expect(202);
    assert.ok(link());
  });
  const u = await db.users.findOne({ email }).select("+passwordHash").orFail();
  await t.test("Argon2id regular pending account, no tenant", async () => {
    assert.ok(u.passwordHash.startsWith("$argon2id$"));
    assert.equal(u.platformRole, "USER");
    assert.equal(u.onboardingStatus, "PENDING");
    assert.equal(await db.memberships.countDocuments({ userId: u._id }), 0);
  });
  await t.test("normalized duplicate registration", async () => {
    await post("register", { ...user, email: email.toUpperCase() }).expect(202);
    assert.equal(await db.users.countDocuments({ email }), 1);
  });
  await t.test("unverified login", async () => {
    await post("login", login).expect(401);
  });
  await t.test("expired verification", async () => {
    await db.verifications.updateOne(
      { userId: u._id },
      { expiresAt: new Date(0) },
    );
    await post("verify-email", { token: link() }).expect(400);
  });
  await t.test("verification resend and limit", async () => {
    for (let i = 0; i < 3; i++)
      await post("resend-verification", { email }).expect(202);
    await post("resend-verification", { email }).expect(429);
  });
  await t.test("verification and reuse", async () => {
    const token = link();
    const record = await db.verifications
      .findOne({ userId: u._id, usedAt: null })
      .orFail();
    await post("verify-email", { token }).expect(204);
    // Read committed state outside the request's transaction before attempting replay.
    const verified = await db.users.findById(u._id).orFail();
    const consumed = await db.verifications
      .findOne({ _id: record._id, userId: u._id })
      .orFail();
    assert.ok(verified.emailVerifiedAt instanceof Date);
    assert.ok(consumed.usedAt instanceof Date);
    assert.ok(consumed.usedAt < consumed.expiresAt);
    const audit = { userId: u._id, event: "EMAIL_VERIFIED" };
    assert.equal(await db.logs.countDocuments(audit), 1);
    await post("verify-email", { token }).expect(400);
    assert.equal(await db.logs.countDocuments(audit), 1);
    assert.equal(
      (await db.users.findById(u._id).orFail()).emailVerifiedAt?.getTime(),
      verified.emailVerifiedAt.getTime(),
    );
  });
  await t.test("invalid password and unauthenticated profile", async () => {
    await post("login", { email, password: newPwd }).expect(401);
    await get("me").expect(401);
  });
  let first = "";
  await t.test("verified login and safe profile", async () => {
    first = await signin();
    const r = await get("me", first).expect(200);
    assert.equal(r.body.email, email);
    assert.ok(!("passwordHash" in r.body));
  });
  await t.test("expired and incorrectly signed access", async () => {
    for (const expired of [true, false]) {
      const sid = (await get("sessions", first)).body[0].id;
      const token = jwt.sign({ sid }, expired ? c.secret : random(), {
        subject: u.id,
        audience: c.audience,
        issuer: c.issuer,
        expiresIn: expired ? -1 : 90,
      });
      await get("me", "pa=" + token).expect(401);
    }
  });
  await t.test(
    "platform authorization and controlled provisioning",
    async () => {
      await get("super-admin", first).expect(403);
      const result = spawnSync(
        process.execPath,
        ["-r", "ts-node/register", "src/auth/provision.ts"],
        {
          env: {
            ...process.env,
            NODE_ENV: "test",
            ADMIN_NAME: user.fullName,
            ADMIN_EMAIL: admin,
            ADMIN_PASSWORD: pwd,
          },
          stdio: "ignore",
          timeout: 60000,
        },
      );
      assert.equal(result.status, 0);
      await assert.rejects(auth.register({ ...user, email: admin }, true));
      const elevated = cookies(
        await post("login", { ...login, email: admin }).expect(200),
      );
      await get("super-admin", elevated).expect(200);
      const other = (await get("sessions", elevated)).body[0].id;
      await http
        .delete(base + "sessions/" + other)
        .set("Cookie", first)
        .set("Origin", c.origin)
        .set("X-Pharmora", "1")
        .expect(404);
    },
  );
  await t.test(
    "tenant boundary, inactive membership and role checks",
    async () => {
      const tenantId = new Types.ObjectId();
      await db.tenants.create({
        _id: tenantId,
        name: "Fixture",
        createdByUserId: u._id,
      });
      const call = (id: Types.ObjectId) =>
        http.get("/api/v1/fixture/" + id).set("Cookie", first);
      const m = await db.memberships.create({
        tenantId,
        userId: u._id,
        role: "PHARMACY_OWNER",
        status: "ACTIVE",
      });
      await call(tenantId).expect(200);
      await call(new Types.ObjectId()).expect(403);
      m.status = "INACTIVE";
      await m.save();
      await call(tenantId).expect(403);
      m.status = "ACTIVE";
      m.role = "STAFF";
      await m.save();
      await call(tenantId).expect(403);
    },
  );
  await t.test("rotation and family replay revocation", async () => {
    const fresh = cookies(await post("refresh", {}, first).expect(204));
    assert.ok(fresh !== first);
    await get("me", first).expect(401);
    await get("me", fresh).expect(200);
    await post("refresh", {}, first).expect(401);
    await get("me", fresh).expect(401);
  });
  await t.test("concurrent refresh fails closed", async () => {
    const a = await signin();
    const replies = await Promise.all([
      post("refresh", {}, a),
      post("refresh", {}, a),
    ]);
    assert.deepEqual(replies.map((x) => x.status).sort(), [204, 401]);
    await get("me", cookies(replies.find((x) => x.status === 204)!)).expect(
      401,
    );
  });
  await t.test("logout", async () => {
    const a = await signin();
    await post("logout", {}, a).expect(204);
    await get("me", a).expect(401);
  });
  await t.test("logout all", async () => {
    const adminLogin = async () =>
      cookies(await post("login", { ...login, email: admin }).expect(200));
    const a = await adminLogin(),
      b = await adminLogin();
    await post("logout-all", {}, a).expect(204);
    await get("me", b).expect(401);
  });
  const before = await signin();
  await t.test("forgot responses and expired reset", async () => {
    await post("forgot-password", { email: "none-" + email }).expect(202);
    await post("forgot-password", { email }).expect(202);
    await db.resets.updateOne({ userId: u._id }, { expiresAt: new Date(0) });
    await post("reset-password", {
      token: link(),
      password: newPwd,
      confirmPassword: newPwd,
    }).expect(400);
  });
  await t.test(
    "reset revokes sessions and audits without sending a second message",
    async () => {
      await post("forgot-password", { email }).expect(202);
      const body = { token: link(), password: newPwd, confirmPassword: newPwd };
      mail.inbox.delete(email);
      await post("reset-password", body).expect(204);
      await post("reset-password", body).expect(400);
      await get("me", before).expect(401);
      await post("refresh", {}, before).expect(401);
      assert.equal(
        await db.sessions.countDocuments({ userId: u._id, revokedAt: null }),
        0,
      );
      assert.ok(
        await db.logs.exists({ userId: u._id, event: "SESSIONS_REVOKED" }),
      );
      assert.equal(mail.inbox.has(email), false);
      assert.ok(
        await db.logs.exists({ userId: u._id, event: "PASSWORD_RESET" }),
      );
    },
  );
  await t.test("password change invalidates sessions", async () => {
    const current = cookies(
      await post("login", { email, password: newPwd }).expect(200),
    );
    await post(
      "change-password",
      { password: pwd, confirmPassword: pwd, currentPassword: newPwd },
      current,
    ).expect(204);
    await get("me", current).expect(401);
    assert.equal(mail.inbox.has(email), false);
    assert.ok(
      await db.logs.exists({ userId: u._id, event: "PASSWORD_CHANGED" }),
    );
    assert.ok(
      await db.logs.exists({ userId: u._id, event: "SESSIONS_REVOKED" }),
    );
  });
  await t.test("suspension and audit", async () => {
    await auth.suspend(u.id);
    await post("login", login).expect(401);
    assert.ok(await db.logs.exists({ event: "SUSPENDED", userId: u._id }));
  });
  await t.test("controlled activation", async () => {
    await auth.activate(u.id);
    assert.ok(await db.users.exists({ _id: u._id, status: "ACTIVE" }));
  });
  await t.test("login rate limiting", async () => {
    await post("login", login).expect(429);
  });
});
