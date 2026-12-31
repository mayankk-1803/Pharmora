import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { v2 as sdk } from "cloudinary";
import { randomUUID } from "node:crypto";
import type { Scope } from "../management/scope";
@Injectable()
export class Cloud {
  constructor(private config: ConfigService) {}
  private options() {
    const cloud_name = this.config.get<string>("CLOUDINARY_CLOUD_NAME");
    if (!cloud_name) throw new ServiceUnavailableException();
    return {
      cloud_name,
      api_key: this.config.getOrThrow<string>("CLOUDINARY_API_KEY"),
      api_secret: this.config.getOrThrow<string>("CLOUDINARY_API_SECRET"),
      secure: true,
      resource_type: "raw" as const,
      type: "authenticated" as const,
      timeout: 20000,
    };
  }
  private root() {
    return (
      this.config.getOrThrow("CLOUD_PREFIX") +
      "/" +
      this.config.getOrThrow("APP_ENV") +
      "/"
    );
  }
  key(s: Scope, extension: string) {
    return (
      this.root() +
      s.tenantId +
      "/" +
      s.pharmacyId +
      "/" +
      randomUUID() +
      "." +
      extension
    );
  }
  private check(key: string) {
    if (!key.startsWith(this.root()) || key.includes(".."))
      throw new ServiceUnavailableException();
  }
  direct(key: string) {
    this.check(key);
    const opts = this.options();
    const fields = {
      public_id: key,
      type: "authenticated",
      overwrite: "false",
      timestamp: String(Math.floor(Date.now() / 1000)),
      use_filename: "false",
    };
    return {
      endpoint:
        "https://api.cloudinary.com/v1_1/" + opts.cloud_name + "/raw/upload",
      fields: {
        ...fields,
        api_key: opts.api_key,
        signature: sdk.utils.api_sign_request(fields, opts.api_secret),
      },
    };
  }
  async verifyTemporary(key: string, assetId: string, bytes: number) {
    this.check(key);
    const row = await sdk.api.resource(key, this.options()).catch(() => {
      throw new ServiceUnavailableException();
    });
    return (
      row.public_id === key &&
      row.asset_id === assetId &&
      row.type === "authenticated" &&
      row.resource_type === "raw" &&
      row.bytes === bytes
    );
  }
  async put(key: string, data: Buffer): Promise<string> {
    this.check(key);
    const opts = this.options();
    return new Promise((resolve, reject) => {
      const fail = () => reject(new ServiceUnavailableException());
      sdk.uploader
        .upload_stream(
          { ...opts, public_id: key, overwrite: false },
          (err, r) => {
            if (
              err ||
              !r ||
              r.public_id !== key ||
              r.type !== "authenticated" ||
              r.resource_type !== "raw" ||
              r.existing
            )
              return fail();
            resolve(r.asset_id);
          },
        )
        .on("error", fail)
        .end(data);
    });
  }
  async get(key: string, bytes: number) {
    this.check(key);
    if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > 10 * 1024 * 1024)
      throw new ServiceUnavailableException();
    const opts = this.options();
    // This delivery signature stays inside the API. The browser receives only bytes.
    const url = sdk.utils.private_download_url(key, "", {
      ...opts,
      expires_at: Math.floor(Date.now() / 1000) + 60,
      attachment: true,
    });
    if (new URL(url).origin !== "https://api.cloudinary.com")
      throw new ServiceUnavailableException();
    const r = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });

    if (!r.ok || !r.body) throw new ServiceUnavailableException();
    const chunks: Buffer[] = [];
    let length = 0;
    for await (const chunk of r.body) {
      length += chunk.length;
      if (length > bytes) throw new ServiceUnavailableException();
      chunks.push(Buffer.from(chunk));
    }
    if (length !== bytes) throw new ServiceUnavailableException();
    return Buffer.concat(chunks);
  }
  async drop(key: string, resource_type: "raw" | "image" | "video" = "raw") {
    this.check(key);
    const result = await sdk.uploader.destroy(key, {
      ...this.options(),
      resource_type,
      invalidate: true,
    });
    if (!["ok", "not found"].includes(result.result))
      throw new ServiceUnavailableException();
  }
}
