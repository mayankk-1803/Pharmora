import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { Cloud } from "../src/media/cloud";
import { Media } from "../src/media/service";
import type { fixture } from "./fixture";
import { windowDates } from "../src/management/rules";
type User = { cookie: string; id: string };
export async function management(
  t: TestContext,
  { app, db, auth }: Awaited<ReturnType<typeof fixture>>,
  a: User,
  b: User,
  code: string,
  origin: string,
) {
  const http = request(app.getHttpServer()),
    base = "/api/v1/pharmacies/" + code + "/";
  const other =
    "/api/v1/pharmacies/" +
    (await auth.profile(b.id)).pharmacies[0].adminCode +
    "/";
  const get = (path: string, u = a) =>
    http.get(base + path).set("Cookie", u.cookie);
  const write = (
    path: string,
    method: "post" | "patch" | "delete" = "post",
    u = a,
  ) =>
    http[method](base + path)
      .set("Cookie", u.cookie)
      .set("Origin", origin)
      .set("X-Pharmora", "1");
  const p = await db.pharmacies.findOne({ adminCode: code }).orFail();
  const scope = { tenantId: p.tenantId.toString(), pharmacyId: p.id };
  const profile = (fields: object, version = 0) =>
    write("profile", "patch").send({ fields, version });
  await t.test(
    "management session, origin and cross-owner checks",
    async () => {
      await http.get(base + "profile").expect(401);
      await http
        .patch(base + "profile")
        .set("Cookie", a.cookie)
        .send({})
        .expect(403);
      await get("profile", b).expect(403);
      await write("profile", "patch", b)
        .send({ fields: { name: "Other" }, version: 0 })
        .expect(403);
    },
  );
  await t.test(
    "legacy pharmacy, sparse edits, identifiers and account",
    async () => {
      const { body } = await get("profile").expect(200);
      assert.equal(body.fields.name, p.name);
      assert.equal(body.timezone, "Asia/Kolkata");
      assert.equal(body.openingHours[0].intervals[0].opens, "20:00");
      const owner = (await auth.profile(a.id)).email;
      const result = await profile({
        businessEmail: "New@Example.invalid",
        name: "Updated Example",
      }).expect(200);
      assert.equal(result.body.fields.businessEmail, "new@example.invalid");
      assert.equal(result.body.fields.city, p.address?.city);
      assert.equal((await auth.profile(a.id)).email, owner);
      assert.equal((await get("dashboard")).body.pharmacy.slug, p.slug);
      await profile({ name: "Outdated" }).expect(409);
    },
  );
  for (const field of [
    "adminCode",
    "tenantId",
    "slug",
    "status",
    "pharmacyType",
    "primaryPharmacist",
    "$set",
    "hospital",
    "businessPhone",
    "pinCode",
    "website",
    "year",
  ])
    await t.test("reject profile field " + field, async () => {
      await profile({ [field]: "bad" }, 1).expect(400);
    });
  await t.test("atomic profile versions and opening hours", async () => {
    const hours = (await get("profile")).body.openingHours;
    hours[0].intervals.push({ opens: "21:00", closes: "23:00" });
    await write("profile", "patch")
      .send({ version: 1, openingHours: hours })
      .expect(400);
    hours[0].intervals.pop();
    hours[0].intervals.push({ opens: "06:00", closes: "08:00" });
    const result = await Promise.all(
      [1, 2].map(() =>
        write("profile", "patch").send({ version: 1, openingHours: hours }),
      ),
    );
    assert.deepEqual(result.map((x) => x.status).sort(), [200, 409]);
    assert.deepEqual((await get("profile")).body.openingHours, hours);
  });
  const licence = {
    number: "UP/ 123",
    name: "Example Health",
    category: "Form 20",
    validity: "EXPIRY",
    due: windowDates("Asia/Kolkata", 30).today,
  };
  let l = "",
    r = "",
    second = "";
  await t.test("create read duplicate and edit licence", async () => {
    const { body } = await write("licences").send(licence).expect(201);
    l = "licences/" + body.id;
    assert.equal(body.indicator, "Soon");
    assert.equal((await get(l)).body.fields.number, licence.number);
    await write("licences")
      .send({ ...licence, number: "up/123" })
      .expect(409);
    await write(l, "patch")
      .send({ version: 0, fields: { notes: "Private" } })
      .expect(200);
    await write(l, "patch")
      .send({ version: 1, fields: { tenantId: "bogus" } })
      .expect(400);
  });
  await t.test(
    "search, filters, bounded pages and private projections",
    async () => {
      const { body } = await get(
        "licences?status=UNKNOWN&category=Form%2020&search=up%2F123&dateStatus=Soon&limit=1",
      ).expect(200);
      assert.equal(body.total, 1);
      assert.equal(body.items[0].fields.notes, undefined);
      assert.equal((await get("licences?page=2&limit=1")).body.items.length, 0);
      assert.equal((await get("licences?search=.*")).body.total, 0);
      await get("licences?limit=101").expect(400);
    },
  );
  await t.test(
    "deny different tenant and authorized workspace substitution",
    async () => {
      await get(l, b).expect(403);
      await write(l, "patch", b).send({}).expect(403);
      await http
        .get(other + l)
        .set("Cookie", a.cookie)
        .expect(404);
      await http
        .patch(other + l)
        .set("Cookie", a.cookie)
        .set("Origin", origin)
        .set("X-Pharmora", "1")
        .send({ version: 1, fields: { name: "Moved" } })
        .expect(404);
    },
  );
  const person = {
    name: "Example Pharmacist",
    number: "REG 01",
    authority: "Example Council",
    email: "private@example.invalid",
    phone: "9876543210",
    validity: "RENEWAL",
    due: "2020-01-01",
  };
  await t.test("association is distinct from login and dates", async () => {
    const members = await db.memberships.countDocuments({
      tenantId: p.tenantId,
    });
    const { body } = await write("pharmacists").send(person).expect(201);
    r = "pharmacists/" + body.id;
    assert.equal(body.indicator, "Passed");
    assert.equal(body.fields.status, "ACTIVE");
    await write("pharmacists")
      .send({ ...person, number: "reg01" })
      .expect(409);
    second =
      "pharmacists/" +
      (
        await write("pharmacists")
          .send({ ...person, number: "02" })
          .expect(201)
      ).body.id;
    assert.equal(
      await db.memberships.countDocuments({ tenantId: p.tenantId }),
      members,
    );
    assert.equal(await db.users.exists({ email: person.email }), null);
    const list = (await get("pharmacists?limit=1&search=REG")).body;
    assert.equal(list.total, 1);
    assert.equal(list.items[0].fields.phone, undefined);
    assert.equal(list.items[0].fields.email, undefined);
    await get(r, b).expect(403);
    await http
      .get(other + r)
      .set("Cookie", a.cookie)
      .expect(404);
  });
  const act = (path: string, action: string, version: number) =>
    write(path + "/" + action).send({ version });
  await t.test(
    "concurrent primary writes preserve a single pointer",
    async () => {
      await Promise.all(
        [r, second].map((v) => act(v, "set-primary", 0).expect(200)),
      );
      const list = (await get("pharmacists")).body.items;
      assert.equal(
        list.filter((x: { primary: boolean }) => x.primary).length,
        1,
      );
      await act(r, "set-primary", 1).expect(200);
      assert.equal((await get(second)).body.primary, false);
    },
  );
  await t.test(
    "pharmacy dashboard summaries and audit attribution",
    async () => {
      await db.logs.create({
        ...scope,
        pharmacyId: (
          await db.pharmacies
            .findOne({ adminCode: other.split("/")[4] })
            .orFail()
        )._id,
        userId: a.id,
        event: "PROFILE_UPDATED",
      });
      const { body } = await get("dashboard").expect(200);
      assert.equal(body.summary.licences.soon, 1);
      assert.equal(body.summary.pharmacists.active, 2);
      assert.equal(body.summary.pharmacists.primary, person.name);
      assert.equal(body.summary.pharmacists.review, 2);
      assert.equal(body.setup.percentage, 100);
      assert.equal(
        body.recentActivity[0].description,
        "Primary pharmacist changed",
      );
      assert.doesNotMatch(
        JSON.stringify(body),
        /REG 01|private@example|Private"/,
      );
    },
  );
  await t.test(
    "deactivation and archive clear primary with no implicit successor",
    async () => {
      await write(r, "patch")
        .send({ version: 2, fields: { status: "INACTIVE" } })
        .expect(200);
      await act(r, "set-primary", 3).expect(409);
      assert.equal(
        (await get("dashboard")).body.summary.pharmacists.primary,
        null,
      );
      await act(second, "set-primary", 1).expect(200);
      await act(second, "archive", 2).expect(200);
      await act(second, "set-primary", 3).expect(409);
      assert.equal(
        (await get("dashboard")).body.summary.pharmacists.primary,
        null,
      );
      await act(second, "restore", 3).expect(200);
      assert.equal((await get(second)).body.primary, false);
    },
  );
  const cloud = app.get(Cloud),
    media = app.get(Media),
    store = new Map<string, Buffer>();
  let reject = false,
    failDelete = false,
    detach = false;
  cloud.put = async (key, data) => {
    if (reject) throw Error("provider");
    store.set(key, data);
    if (detach)
      await db.assets.updateOne({ ...scope, key }, { phase: "DELETE" });
    return "private-fixture";
  };
  cloud.get = async (key) => {
    const data = store.get(key);
    assert.ok(data);
    return Buffer.from(data);
  };
  cloud.drop = async (key) => {
    if (failDelete) throw Error("retry");
    store.delete(key);
  };
  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  const doc = await PDFDocument.create();
  doc.addPage();
  const pdf = Buffer.from(await doc.save());
  const logo = "profile/self/media/",
    upload = (replace?: string) => {
      const req = write(logo + "logo");
      if (replace) req.set("X-Replace", replace);
      return req.attach("file", png, "demo.png");
    };
  let old = "",
    certificate = "";
  await t.test(
    "private upload metadata, unsigned denial and validation",
    async () => {
      await write(logo + "logo", "post", b)
        .attach("file", png, "demo.png")
        .expect(403);
      await write(logo + "logo")
        .attach("file", pdf, "demo.png")
        .expect(400);
      await get(logo + "bogus").expect(400);
      const { body } = await upload().expect(201);
      old = body.id;
      assert.deepEqual(Object.keys(body).sort(), [
        "bytes",
        "filename",
        "id",
        "mime",
        "slot",
      ]);
      await http.get(base + logo + old).expect(401);
      await get(logo + old, b).expect(403);
      await get(logo + old)
        .expect("Cache-Control", /no-store/)
        .expect(200);
      await media.cleanup(scope, old);
      assert.equal(store.size, 1);
    },
  );
  await t.test(
    "provider and association failures preserve attached asset and reclaim orphans",
    async () => {
      reject = true;
      await upload(old).expect(503);
      reject = false;
      detach = true;
      await upload(old).expect(409);
      detach = false;
      assert.equal(store.size, 1);
      await get(logo + old).expect(200);
      assert.equal((await get("dashboard")).body.logo, old);
    },
  );
  await t.test(
    "replacement cleanup retries without deleting new attachment",
    async () => {
      failDelete = true;
      const next = (await upload(old).expect(201)).body.id;
      await get(logo + old).expect(404);
      await get(logo + next).expect(200);
      failDelete = false;
      await db.assets.updateOne(
        { ...scope, _id: old },
        { retryAt: new Date(0) },
      );
      await media.cleanup(scope, old);
      assert.equal(store.size, 1);
      await write(logo + next, "delete").expect(204);
      await get(logo + next).expect(404);
    },
  );
  await t.test(
    "private documents bind to parent, survive archive, restore and removal",
    async () => {
      const path = l + "/media/";
      certificate = (
        await write(path + "certificate")
          .attach("file", pdf, "demo.pdf")
          .expect(201)
      ).body.id;
      await get(r + "/media/" + certificate).expect(404);
      await get(path + certificate, b).expect(403);
      await http
        .get(other + path + certificate)
        .set("Cookie", a.cookie)
        .expect(404);
      await write(r + "/media/registration")
        .set("X-Replace", certificate)
        .attach("file", pdf, "demo.pdf")
        .expect(409);
      await act(l, "archive", 1).expect(200);
      await act(l, "archive", 2).expect(409);
      assert.equal((await get("licences?archived=true")).body.total, 1);
      assert.deepEqual((await get(path + certificate).expect(200)).body, pdf);
      await write(path + certificate, "delete").expect(404);
      await act(l, "restore", 2).expect(200);
      await act(l, "restore", 3).expect(409);
      await write(path + certificate, "delete").expect(204);
      await get(path + certificate).expect(404);
    },
  );
  await t.test("pharmacist photo upload, ownership and removal", async () => {
    const photo = r + "/media/";
    const file = await write(photo + "photo")
      .attach("file", png, "photo.png")
      .expect(201);
    await get(photo + file.body.id).expect(200);
    await get(second + "/media/" + file.body.id).expect(404);
    await write(second + "/media/" + file.body.id, "delete").expect(404);
    await http
      .post(other + photo + "photo")
      .set("Cookie", a.cookie)
      .set("Origin", origin)
      .set("X-Pharmora", "1")
      .attach("file", png, "sample.png")
      .expect(404);
    await write(photo + file.body.id, "delete").expect(204);
  });
  await t.test("new indexes and private media audit", async () => {
    for (const model of [db.pharmacists, db.licences]) {
      const indexes = await model.collection.indexes();
      assert.ok(
        indexes.some(
          (i) =>
            i.unique &&
            Object.keys(i.key).join(",") === "tenantId,pharmacyId,normalized",
        ),
      );
    }
    const log = await db.logs
      .findOne({ ...scope, event: "DOCUMENT_ACCESSED" })
      .orFail();
    assert.equal(log.resourceId?.toString(), l.split("/")[1]);
    assert.doesNotMatch(
      JSON.stringify(log),
      /demo.pdf|cloudinary|private-fixture/,
    );
  });
  await t.test(
    "unverified and revoked sessions cannot read management data",
    async () => {
      const user = await db.users.findById(a.id).orFail();
      await db.users.updateOne(
        { _id: a.id },
        { $unset: { emailVerifiedAt: 1 } },
      );
      try {
        await get("profile").expect(401);
      } finally {
        await db.users.updateOne(
          { _id: a.id },
          { emailVerifiedAt: user.emailVerifiedAt },
        );
      }
      await db.sessions.updateMany({ userId: a.id }, { revokedAt: new Date() });
      await get("licences").expect(401);
      await get("pharmacists").expect(401);
      await write("profile", "patch")
        .send({ version: 2, fields: { name: "Invalid" } })
        .expect(401);
    },
  );
}
