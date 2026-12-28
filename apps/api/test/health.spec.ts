import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { configure } from "../src/common/http";
import { HealthController } from "../src/health/health";
import { Database } from "../src/database/database";
import { RedisService } from "../src/redis/redis";
const db = { ping: jest.fn(async () => false) },
  redis = { ping: jest.fn(async () => true) };
@Module({
  controllers: [HealthController],
  providers: [
    { provide: Database, useValue: db },
    { provide: RedisService, useValue: redis },
  ],
})
class Fixture {}
let app: NestExpressApplication;
beforeAll(async () => {
  app = await NestFactory.create<NestExpressApplication>(Fixture, {
    logger: false,
    bodyParser: false,
  });
  configure(app, false);
  await app.init();
});
afterAll(async () => {
  await app.close();
});
test("liveness independent of dependencies", async () => {
  await request(app.getHttpServer())
    .get("/api/v1/health/live")
    .expect("X-Content-Type-Options", "nosniff")
    .expect(200, { status: "ok" });
});
test("docs disabled outside development", async () => {
  await request(app.getHttpServer()).get("/api/docs").expect(404);
});
test.each([
  [true, true, 200],
  [false, true, 503],
  [true, false, 503],
  [false, false, 503],
])("db %s redis %s", async (a, b, status) => {
  db.ping.mockResolvedValue(Boolean(a));
  redis.ping.mockResolvedValue(Boolean(b));
  for (const suffix of ["", "/ready"]) {
    const r = await request(app.getHttpServer())
      .get("/api/v1/health" + suffix)
      .expect(Number(status));
    expect(r.headers["x-request-id"]).toBeTruthy();
    expect(r.body).toEqual(
      status === 200
        ? { status: "ok" }
        : {
            statusCode: 503,
            message: "Service unavailable",
            requestId: r.headers["x-request-id"],
          },
    );
  }
});
