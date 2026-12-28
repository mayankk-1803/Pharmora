import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from "@nestjs/config";
import { configure } from "../src/common/http";
import { HealthController } from "../src/health/health";
import { Database } from "../src/database/database";
import { RedisService } from "../src/redis/redis";
import assert from "node:assert/strict";
@Module({
  controllers: [HealthController],
  providers: [
    RedisService,
    {
      provide: ConfigService,
      useValue: new ConfigService({
        REDIS_HOST: "localhost",
        REDIS_PORT: 6382,
      }),
    },
    { provide: Database, useValue: { ping: async () => false } },
  ],
})
class Fixture {}
async function smoke() {
  const app = await NestFactory.create<NestExpressApplication>(Fixture, {
    logger: false,
    bodyParser: false,
  });
  configure(app, true);
  try {
    await app.listen(3401, "127.0.0.1");
    assert.equal(await app.get(RedisService).ping(), true);
    for (const [path, status] of [
      ["3401/api/docs", 200],
      ["3400/", 200],
      ["3400/api/v1/health/live", 200],
      ["3400/api/v1/health", 503],
      ["3400/api/v1/health/ready", 503],
    ] as const) {
      const response = await fetch("http://127.0.0.1:" + path);
      console.log(path, response.status);
      assert.equal(response.status, status);
      if (path.includes("/health"))
        assert.ok(response.headers.has("x-request-id"));
      await response.text();
    }
  } finally {
    await app.close();
  }
}
void smoke();
