import "reflect-metadata";
import "./test-env";
import { AppModule } from "../src/main";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { Controller, Get, Module } from "@nestjs/common";
import { Types } from "mongoose";
import { TenantRoles } from "../src/common/decorators/auth";
import { configure } from "../src/common/http";
import { Store } from "../src/auth/store";
import { Mail } from "../src/mail/mail";
import { AuthService } from "../src/auth/auth.service";
@Controller("fixture/:tenantId")
class TenantFixture {
  @TenantRoles("PHARMACY_OWNER") @Get() owner() {
    return { ok: true };
  }
}
export async function fixture() {
  @Module({ controllers: [TenantFixture], imports: [AppModule] })
  class TestApp {}
  const app = await NestFactory.create<NestExpressApplication>(TestApp, {
    logger: false,
    abortOnError: false,
    bodyParser: false,
  });
  configure(app, false);
  await app.init();
  const db = app.get(Store),
    mail = app.get(Mail),
    auth = app.get(AuthService);
  if (db.connection.name !== "pharmora_test") throw Error("Unsafe database");
  const email = new Types.ObjectId() + "@example.invalid",
    admin = "admin-" + email;
  async function cleanup() {
    try {
      if (db.connection.name !== "pharmora_test")
        throw Error("Unsafe database");
      const ids = await db.users
        .find({ email: { $in: [email, admin] } })
        .distinct("_id");
      const q = { userId: { $in: ids } };
      const tenantIds = await db.tenants
        .find({ createdByUserId: { $in: ids } })
        .distinct("_id");
      const scope = { tenantId: { $in: tenantIds } };
      await Promise.all([
        db.drafts.deleteMany(q),
        db.websites.deleteMany(scope),
        db.assets.deleteMany(scope),
        db.licences.deleteMany(scope),
        db.pharmacists.deleteMany(scope),
        db.themes.deleteMany(scope),
        db.pharmacies.deleteMany(scope),
        db.tenants.deleteMany({ _id: { $in: tenantIds } }),
        db.memberships.deleteMany(q),
        db.sessions.deleteMany(q),
        db.logs.deleteMany(q),
        db.resets.deleteMany(q),
        db.verifications.deleteMany(q),
      ]);
      await db.users.deleteMany({ _id: { $in: ids } });
    } finally {
      await app.close();
    }
  }
  return { app, db, mail, auth, email, admin, cleanup };
}
