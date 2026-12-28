import { management } from "./management.live";
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { fixture } from "./fixture";
import { random } from "../src/common/utilities/tokens";
import { Identifiers, normalize, valid } from "../src/onboarding/identifiers";
import { days, validateFinal } from "../src/onboarding/dto";
import { ConfigService } from "@nestjs/config";
import type { Settings } from "../src/config/security";
const data = {
  name: "Rose Hill Pharmacy",
  pharmacyType: "RETAIL",
  addressLine1: "4 Lake Road",
  locality: "Green Park",
  city: "Lucknow",
  district: "Lucknow",
  state: "Uttar Pradesh",
  country: "India",
  pinCode: "226001",
  businessEmail: "contact@example.invalid",
  businessPhone: "9876543210",
  openingHours: days.map((day) => ({
    day,
    mode: "OPEN",
    opens: "20:00",
    closes: "04:00",
  })),
  slug: "",
};
for (const [label, patch] of Object.entries({
  name: { name: "  " },
  type: { pharmacyType: "OTHER" },
  phone: { businessPhone: "123" },
  pin: { pinCode: "012345" },
  hours: {
    openingHours: data.openingHours.map((h) => ({ ...h, opens: "04:00" })),
  },
  time: {
    openingHours: data.openingHours.map((h) => ({ ...h, opens: "25:00" })),
  },
  days: { openingHours: [] },
  email: { businessEmail: "bad" },
  ownership: { tenantId: "x" },
}))
  test("reject invalid " + label, () => {
    assert.throws(() => validateFinal({ ...data, ...patch }));
  });
test("normalize punctuation and spacing", () => {
  assert.equal(normalize("  Rose & Hill – Pharmacy!"), "rose-hill-pharmacy");
});
for (const slug of [
  "admin",
  "super-admin",
  "privacy",
  "terms",
  "123456",
  "12-34",
  "../unsafe",
  "",
])
  test("reject slug " + slug, () => assert.ok(!valid(slug)));
test("Atlas onboarding", async (t) => {
  const context = await fixture();
  const { app, db, mail, auth, email, admin, cleanup } = context;
  t.after(cleanup);
  const http = request(app.getHttpServer()),
    base = "/api/v1/",
    origin = app.get(ConfigService).getOrThrow<Settings>("security").origin;
  const sign = async (email: string) => {
    const password = random();
    await auth.register({
      email,
      password,
      confirmPassword: password,
      fullName: "Test Owner",
    });
    await auth.verifyEmail(mail.inbox.get(email)!.split("#").pop()!);
    const res = await http
      .post(base + "auth/login")
      .set("Origin", origin)
      .set("X-Pharmora", "1")
      .send({ email, password })
      .expect(200);
    return {
      id: res.body.id as string,
      cookie: (res.headers["set-cookie"] as unknown as string[])
        .map((v) => v.split(";")[0])
        .join("; "),
    };
  };
  const a = await sign(email),
    b = await sign(admin);
  const get = (path: string, u = a) =>
    http.get(base + path).set("Cookie", u.cookie);
  const send = (path: string, d: object, u = a) =>
    (path === "draft"
      ? http.patch(base + "onboarding/draft")
      : http.post(base + "onboarding/" + path)
    )
      .set("Origin", origin)
      .set("X-Pharmora", "1")
      .set("Cookie", u.cookie)
      .send(d);
  const save = (version: number, formData: object, u = a) =>
    send("draft", { version, currentStep: 3, formData }, u);
  const finish = (version: number, u = a) =>
    send("complete", { version, confirmed: true }, u);
  const userId = a.id;
  await t.test("pending", async () => {
    assert.equal(
      (await get("onboarding/status")).body.onboardingStatus,
      "PENDING",
    );
  });
  await t.test("anonymous rejected", async () => {
    await http.get(base + "onboarding/draft").expect(401);
  });
  await t.test("reject ownership fields", async () => {
    await save(0, { userId: b.id }).expect(400);
  });
  await t.test("create partial", async () => {
    await save(0, { name: data.name }).expect(200);
  });
  await t.test("draft retrieval and isolation", async () => {
    assert.equal((await get("onboarding/draft")).body.formData.name, data.name);
    assert.equal((await get("onboarding/draft", b)).body.version, 0);
  });
  await t.test("reject incomplete", async () => {
    await finish(1).expect(400);
  });
  await t.test("update", async () => {
    await save(1, data).expect(200);
  });
  await t.test("stale updates", async () => {
    await save(1, {}).expect(409);
    assert.equal((await db.drafts.findOne({ userId }))?.version, 2);
  });
  await t.test("confirmation required", async () => {
    await send("complete", { version: 2, confirmed: false }).expect(400);
  });
  await t.test("reserved", async () => {
    await send("slug-availability", {
      name: data.name,
      city: data.city,
      locality: data.locality,
      slug: "login",
    }).expect(400);
  });
  await t.test("rollback after last write", async () => {
    const log = db.log.bind(db);
    let scope = "";
    db.log = async (event, user, tenant) => {
      if (event === "ONBOARDING_COMPLETED") {
        scope = tenant!;
        throw Error("fault");
      }
      await log(event, user, tenant);
    };
    try {
      await finish(2).expect(500);
    } finally {
      db.log = log;
    }
    assert.ok(scope);
    assert.ok(!(await db.tenants.exists({ _id: scope })));
    for (const collection of [
      "pharmacies",
      "themes",
      "websites",
      "memberships",
      "audit_logs",
    ])
      assert.equal(
        await db.connection.collection(collection).countDocuments({
          tenantId: new db.connection.base.Types.ObjectId(scope),
        }),
        0,
      );
    assert.equal((await auth.profile(userId)).onboardingStatus, "PENDING");
    assert.ok(await db.drafts.exists({ userId }));
  });
  await t.test("concurrent submit exactly once", async () => {
    const pair = await Promise.all([finish(2), finish(2)]);
    assert.deepEqual(pair.map((p) => p.status).sort(), [201, 409]);
    assert.equal(
      await db.tenants.countDocuments({ createdByUserId: userId }),
      1,
    );
  });
  await t.test("reject replay", async () => {
    await finish(2).expect(409);
    await save(0, {}).expect(409);
  });
  const tenant = await db.tenants.findOne({ createdByUserId: userId }).orFail(),
    tenantId = tenant._id;
  const p = await db.pharmacies.findOne({ tenantId }).orFail();
  const path = "pharmacies/admin-context/" + p.adminCode;
  await t.test("six digit and owner profile", async () => {
    assert.match(p.adminCode, /^[1-9]\d{5}$/);
    const profile = await auth.profile(userId);
    assert.equal(profile.platformRole, "USER");
    assert.equal(profile.onboardingStatus, "COMPLETED");
    assert.equal(profile.pharmacies[0].adminCode, p.adminCode);
    assert.ok(
      await db.memberships.exists({ userId, tenantId, role: "PHARMACY_OWNER" }),
    );
  });
  await t.test("theme and unpublished draft", async () => {
    const theme = await db.themes
      .findOne({ tenantId, pharmacyId: p._id })
      .orFail();
    assert.equal(theme.preset, "CLINICAL_PREMIUM");
    assert.ok(
      await db.websites.exists({
        tenantId,
        pharmacyId: p._id,
        themeId: theme._id,
        status: "DRAFT",
        publishedAt: null,
      }),
    );
  });
  await t.test("audit once per lifecycle event", async () => {
    assert.equal(await db.logs.countDocuments({ tenantId, userId }), 6);
    assert.equal(
      await db.logs.countDocuments({ userId, event: "ONBOARDING_STARTED" }),
      1,
    );
    assert.ok(!(await db.drafts.exists({ userId })));
  });
  const dashboard = "pharmacies/" + p.adminCode + "/dashboard";
  await t.test(
    "dashboard requires session and conceals malformed or unknown codes",
    async () => {
      await http.get(base + dashboard).expect(401);
      await get("pharmacies/012345/dashboard").expect(403);
      let code = 100000;
      while (await db.pharmacies.exists({ adminCode: String(code) })) code++;
      await get("pharmacies/" + code + "/dashboard").expect(403);
    },
  );
  await t.test("owner dashboard contract and privacy", async () => {
    const { body } = await get(dashboard)
      .expect(200)
      .expect("Cache-Control", /no-store/);
    assert.equal(body.pharmacy.name, data.name);
    assert.equal(body.website.theme, "CLINICAL_PREMIUM");
    assert.equal(body.website.status, "DRAFT");
    assert.equal(body.website.publicPath, "/" + p.slug);
    assert.equal(body.setup.percentage, 67);
    assert.equal(body.completion.percentage, 100);
    assert.equal(body.setup.total, 6);
    assert.deepEqual(body.metrics, {
      inventory: { available: false, count: null },
      compliance: { available: false, score: null },
    });
    assert.doesNotMatch(
      JSON.stringify(body),
      /tenantId|userId|_id|password|token|session|themeId/i,
    );
    assert.equal(body.recentActivity.length, 5);
    for (const item of body.recentActivity)
      assert.deepEqual(Object.keys(item).sort(), ["at", "description"]);
  });
  for (const role of ["STAFF", "PHARMACIST"])
    await t.test("deny dashboard to " + role, async () => {
      await db.memberships.updateOne({ tenantId, userId }, { role });
      try {
        await get(dashboard).expect(403);
        await get("pharmacies/" + p.adminCode + "/profile").expect(403);
      } finally {
        await db.memberships.updateOne(
          { tenantId, userId },
          { role: "PHARMACY_OWNER" },
        );
      }
    });
  await t.test("deny suspended pharmacy", async () => {
    await db.pharmacies.updateOne({ tenantId }, { status: "SUSPENDED" });
    try {
      await get(dashboard).expect(403);
      await get("pharmacies/" + p.adminCode + "/profile").expect(403);
    } finally {
      await db.pharmacies.updateOne({ tenantId }, { status: "ACTIVE" });
    }
  });
  await t.test("private context", async () => {
    await http.get(base + path).expect(401);
    await get("pharmacies/admin-context/000123").expect(403);
    assert.equal((await get(path)).body.name, data.name);
  });
  await t.test("suspended", async () => {
    await db.tenants.updateOne({ _id: tenantId }, { status: "SUSPENDED" });
    await get(path).expect(403);
    await get(dashboard).expect(403);
    await get("pharmacies/" + p.adminCode + "/profile").expect(403);
    assert.deepEqual((await get("pharmacies/me")).body, []);
    await db.tenants.updateOne({ _id: tenantId }, { status: "ACTIVE" });
  });
  await t.test("inactive", async () => {
    await db.memberships.updateOne({ tenantId }, { status: "INACTIVE" });
    await get(dashboard).expect(403);
    await get("pharmacies/" + p.adminCode + "/profile").expect(403);
    await get(path).expect(403);
    await db.memberships.updateOne({ tenantId }, { status: "ACTIVE" });
  });
  await t.test("duplicate explicit slug", async () => {
    await save(0, { ...data, slug: p.slug }, b).expect(200);
    await finish(1, b).expect(409);
  });
  await t.test("bounded exhaustion leaves account pending", async () => {
    await save(1, data, b).expect(200);
    const ids = app.get(Identifiers),
      original = ids.code;
    ids.code = () => p.adminCode;
    try {
      await finish(2, b).expect(503);
    } finally {
      ids.code = original;
    }
    assert.equal((await auth.profile(b.id)).onboardingStatus, "PENDING");
    assert.equal(await db.tenants.countDocuments({ createdByUserId: b.id }), 0);
  });
  await t.test("collision retry and locality suffix", async () => {
    const ids = app.get(Identifiers),
      code = ids.code.bind(ids);
    let calls = 0;
    ids.code = () => (calls++ === 0 ? p.adminCode : code());
    try {
      await finish(2, b).expect(201);
    } finally {
      ids.code = code;
    }
    assert.ok(calls >= 2);
    const second = await db.pharmacies
      .findOne({
        adminCode: (await auth.profile(b.id)).pharmacies[0].adminCode,
      })
      .orFail();
    assert.notEqual(second.adminCode, p.adminCode);
    assert.notEqual(second.slug, p.slug);
    assert.match(second.slug, /^rose-hill-pharmacy-/);
  });
  await t.test("cross tenant denied", async () => {
    await get(path, b).expect(403);
    await get(dashboard, b).expect(403);
  });
  await t.test(
    "only active owner choices in multi-tenant selector",
    async () => {
      const other = await db.tenants
        .findOne({ createdByUserId: b.id })
        .orFail();
      const membership = await db.memberships.create({
        tenantId: other._id,
        userId,
        status: "ACTIVE",
        role: "STAFF",
      });
      assert.equal((await auth.profile(userId)).pharmacies.length, 1);
      membership.role = "PHARMACY_OWNER";
      await membership.save();
      assert.equal((await auth.profile(userId)).pharmacies.length, 2);
    },
  );
  await t.test("account switch rejects stale browser requests", async () => {
    await get(path).set("X-Profile", b.id).expect(403);
  });
  await t.test("super admin has no bypass", async () => {
    await db.users.updateOne({ _id: b.id }, { platformRole: "SUPER_ADMIN" });
    await get(path, b).expect(403);
    await get("onboarding/status", b).expect(403);
  });
  await t.test(
    "activity excludes other tenants and security events",
    async () => {
      const other = await db.tenants
        .findOne({ createdByUserId: b.id })
        .orFail();
      await db.log("LOGIN", userId, tenantId.toString());
      await db.log("TENANT_CREATED", b.id, other.id);
      const { body } = await get(dashboard).expect(200);
      assert.equal(
        body.recentActivity[0].description,
        "Pharmacy onboarding completed · Workspace",
      );
      assert.ok(
        body.recentActivity.every(
          (v: { description: string }) => v.description,
        ),
      );
    },
  );
  await t.test("missing theme retains website", async () => {
    await db.themes.deleteOne({ tenantId, pharmacyId: p._id });
    assert.equal((await get(dashboard).expect(200)).body.website.theme, null);
  });
  await t.test("missing website and empty activity", async () => {
    await db.websites.deleteOne({ tenantId, pharmacyId: p._id });
    await db.logs.deleteMany({ tenantId, userId });
    const { body } = await get(dashboard).expect(200);
    assert.equal(body.website, null);
    assert.deepEqual(body.recentActivity, []);
  });
  await t.test("required indexes", async () => {
    for (const [collection, key] of [
      ["pharmacies", "slug"],
      ["pharmacies", "adminCode"],
      ["pharmacies", "tenantId"],
      ["memberships", "userId,tenantId"],
      ["themes", "tenantId,pharmacyId"],
      ["websites", "pharmacyId"],
      ["onboarding_drafts", "userId"],
    ])
      assert.ok(
        (await db.connection.collection(collection).indexes()).some(
          (i) =>
            Object.keys(i.key).join() === key &&
            (key === "tenantId" || i.unique),
        ),
      );
  });
  await management(t, context, a, b, p.adminCode, origin);
});
