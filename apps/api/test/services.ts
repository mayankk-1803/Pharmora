import "reflect-metadata";
import { RedisConnection } from "bullmq";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { ConfigService } from "@nestjs/config";
import { validate } from "../src/config/validate";
import { Database } from "../src/database/database";
import { RedisService } from "../src/redis/redis";
process.loadEnvFile();
async function check() {
  const redis = new RedisService(
    new ConfigService({
      REDIS_HOST: process.env.REDIS_HOST,
      REDIS_PORT: Number(process.env.REDIS_PORT),
    }),
  );
  const ok = await redis.ping();
  redis.onModuleDestroy();
  console.log("Redis ping", ok);
  if (!ok) process.exitCode = 1;
  if (ok) {
    const bull = new RedisConnection({
      host: process.env.REDIS_HOST,
      port: Number(process.env.REDIS_PORT),
      family: 4,
      retryStrategy: () => null,
    });
    bull.on("error", () => {});
    try {
      await bull.client;
      assert.equal(bull.status, "ready");
      console.log("BullMQ connected", bull.redisVersion);
    } finally {
      await bull.close();
    }
  }
  if (!process.env.MONGODB_URI) {
    console.log("Atlas blocked: missing MONGODB_URI");
    process.exitCode = 1;
    return;
  }
  const config = validate({ ...process.env, NODE_ENV: "test" });
  if (config.DB_NAME !== "pharmora_test") throw Error("Unsafe test database");
  const db = new Database(new ConfigService(config));
  try {
    const result = await db.ping();
    console.log("Atlas test ping", result);
    assert.ok(result);
  } finally {
    await db.onModuleDestroy();
  }
  const connection = await mongoose
    .createConnection(config.MONGODB_URI, {
      dbName: config.DB_NAME,
      tls: true,
      authSource: "admin",
      serverSelectionTimeoutMS: 10000,
      autoIndex: false,
      autoCreate: false,
    })
    .asPromise();
  try {
    const selected = connection.db;
    assert.equal(selected?.databaseName, "pharmora_test");
    assert.ok(selected);
    const options = connection.getClient().options;
    assert.ok(
      options.tls &&
        options.credentials &&
        options.rejectUnauthorized !== false,
    );
    const marker = randomUUID();
    const collection = await selected.createCollection(
      "module01_probe_" + marker.replaceAll("-", ""),
    );
    try {
      const { insertedId } = await collection.insertOne({ marker });
      assert.equal(
        (await collection.findOne({ _id: insertedId }))?.marker,
        marker,
      );
      console.log("Authenticated TLS read/write verified in pharmora_test");
    } finally {
      assert.ok(await collection.drop());
      console.log("Isolated probe collection dropped");
    }
  } finally {
    await connection.close();
  }
}
check().catch(() => {
  console.error("Service check failed");
  process.exitCode = 1;
});
