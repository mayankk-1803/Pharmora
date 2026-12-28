import "./test-env";
import { ConfigService } from "@nestjs/config";
import { validate } from "../src/config/validate";
import { Cloud } from "../src/media/cloud";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";
async function run() {
  const config = validate(process.env);
  const cloud = new Cloud(new ConfigService(config));
  const scope = {
    tenantId: randomBytes(12).toString("hex"),
    pharmacyId: randomBytes(12).toString("hex"),
  };
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const png = await sharp({
    create: { width: 40, height: 40, channels: 3, background: "#2463eb" },
  })
    .png()
    .toBuffer();
  for (const [ext, data] of [
    ["png", png],
    ["pdf", Buffer.from(await pdf.save())],
  ] as const) {
    const key = cloud.key(scope, ext);
    assert.ok(key.includes("/test/"));
    await cloud.put(key, data);
    console.log(ext, "authenticated upload passed");
    try {
      for (const type of ["authenticated", "upload"]) {
        const r = await fetch(
          "https://res.cloudinary.com/" +
            process.env.CLOUDINARY_CLOUD_NAME +
            "/raw/" +
            type +
            "/v1/" +
            key,
          { redirect: "manual", signal: AbortSignal.timeout(15000) },
        );
        console.log("unsigned", type, r.status);
        assert.ok([401, 403, 404].includes(r.status));
      }
      assert.deepEqual(await cloud.get(key, data.length), data);
      console.log("authorized byte comparison passed");
    } finally {
      await cloud.drop(key);
      console.log("test asset removed");
    }
  }
}
run().catch((e) => {
  console.error("Cloud check failed", e.name, e.http_code ?? e.status ?? "");
  process.exitCode = 1;
});
