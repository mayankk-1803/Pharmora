import {
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { z } from "zod";
import { Store } from "../auth/store";
import { InputError, audit, parse, type Owner } from "../management/scope";
import { Cloud } from "./cloud";
import { imageLimit, documentLimit, type Upload } from "./files";

const start = z.strictObject({
  filename: z
    .string()
    .min(1)
    .max(180)
    .regex(/^[\p{L}\p{N} _-]+\.[a-zA-Z0-9]+$/u),
  bytes: z.number().int().positive(),
  repeatOf: z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .optional(),
});
const complete = z.strictObject({
  intent: z.string().regex(/^[a-f0-9]{24}$/),
  assetId: z.string().regex(/^[a-zA-Z0-9_-]{16,100}$/),
});
const mime: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
  csv: "text/csv",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export type Policy = "image" | "document" | "certificate" | "import";
const minute = 60000;
const unavailable = () =>
  new InputError(
    "file",
    "Cloudinary verification or private download failed. Retry or contact the administrator.",
    503,
  );

@Injectable()
export class UploadIntents implements OnModuleInit, OnModuleDestroy {
  constructor(
    private db: Store,
    private cloud: Cloud,
  ) {}
  async issue(o: Owner, purpose: string, policy: Policy, body: unknown) {
    const d = parse(start, body);
    const ext = /\.([a-z0-9]+)$/i.exec(d.filename)?.[1]?.toLowerCase() ?? "";
    const document = policy === "document" || policy === "certificate";
    if (
      !Object.hasOwn(mime, ext) ||
      (policy !== "import" && ["xlsx", "csv"].includes(ext)) ||
      (policy === "image" && ext === "pdf") ||
      (policy === "document" && ext === "webp") ||
      (d.repeatOf && !["import/ADD", "import/RECONCILE"].includes(purpose))
    )
      throw new InputError(
        "file",
        "Unsupported file type or import operation.",
      );
    if (d.bytes > (document ? documentLimit : imageLimit))
      throw new InputError(
        "file",
        document
          ? "Choose a document up to 10 MB."
          : "Choose a file up to 5 MB.",
        413,
      );
    const actor = { ...o.scope, userId: o.userId };
    if (
      (await this.db.uploadIntents.countDocuments({
        ...actor,
        createdAt: { $gt: new Date(Date.now() - minute) },
      })) >= 12
    )
      throw new InputError(
        "file",
        "Upload limit reached. Wait a minute before retrying.",
        429,
      );
    const key = this.cloud.key(o.scope, ext);
    const signed = this.cloud.direct(key);
    const now = Date.now(),
      expiresAt = new Date(now + 5 * minute);
    const row = await this.db.uploadIntents.create({
      ...actor,
      purpose,
      key,
      filename: d.filename,
      mime: mime[ext],
      bytes: d.bytes,
      repeatOf: d.repeatOf,
      state: "OPEN",
      expiresAt,
      cleanAt: expiresAt,
      finalSweep: new Date(now + 75 * minute),
    });
    await audit(this.db, o, "UPLOAD_INTENT_CREATED", "upload", String(row._id));
    return { ...signed, intent: String(row._id), expiresAt };
  }
  async finish<T>(
    o: Owner,
    purpose: string,
    input: unknown,
    save: (file: Upload, id: string, repeatOf?: string) => Promise<T>,
  ) {
    const d = parse(complete, input);
    const target = { ...o.scope, userId: o.userId, purpose, _id: d.intent };
    const row = await this.db.uploadIntents
      .findOneAndUpdate(
        { ...target, state: "OPEN", expiresAt: { $gt: new Date() } },
        {
          $set: {
            state: "CHECKING",
            cleanAt: new Date(Date.now() + 10 * minute),
          },
        },
        { new: true },
      )
      .lean();
    if (!row)
      throw new InputError(
        "file",
        "Upload intent expired, already used or unavailable. Select the file again.",
        409,
      );
    try {
      const verified = await this.cloud
        .verifyTemporary(row.key, d.assetId, row.bytes)
        .catch(() => {
          throw unavailable();
        });
      if (!verified)
        throw new InputError(
          "file",
          "Cloudinary asset does not match the authorized upload.",
          403,
        );
      const buffer = await this.cloud.get(row.key, row.bytes).catch(() => {
        throw unavailable();
      });
      const result = await save(
        { buffer, originalname: row.filename, mimetype: row.mime },
        d.intent,
        row.repeatOf ?? undefined,
      );
      return result;
    } finally {
      // A queued import atomically takes ownership in its staging transaction.
      await this.db.uploadIntents
        .updateOne(
          { ...target, state: "CHECKING" },
          { $set: { state: "CLEANUP", cleanAt: new Date() } },
        )
        .catch(() => undefined);
    }
  }
  private timer?: NodeJS.Timeout;
  private running = false;
  onModuleInit() {
    if (this.db.connection.name === "pharmora_test") return;
    this.timer = setInterval(
      () => void this.sweep().catch(() => undefined),
      minute,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async sweep() {
    if (this.running) return;
    this.running = true;
    try {
      for (let i = 0; i < 24; i++) {
        const row = await this.db.uploadIntents
          .findOneAndUpdate(
            { cleanAt: { $lte: new Date() } },
            {
              $set: {
                state: "CLEANUP",
                cleanAt: new Date(Date.now() + 5 * minute),
              },
            },
            { sort: { cleanAt: 1 }, new: true },
          )
          .lean();
        if (!row) break;
        try {
          await this.cloud.drop(row.key);
          // Cloudinary signatures outlive the app intent and do not bind resource_type.
          // Repeat deletion after the provider window, including alternate resource types.
          if (row.finalSweep.getTime() > Date.now()) {
            await this.db.uploadIntents.updateOne(
              { _id: row._id },
              { $set: { cleanAt: row.finalSweep } },
            );
          } else {
            await this.cloud.drop(row.key, "image");
            await this.cloud.drop(row.key, "video");
            await this.db.uploadIntents.deleteOne({
              _id: row._id,
              state: "CLEANUP",
            });
          }
        } catch {
          /* The lease schedules a bounded retry, without logging provider data. */
        }
      }
    } finally {
      this.running = false;
    }
  }
}
