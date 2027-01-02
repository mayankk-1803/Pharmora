import { z } from "zod";
import { parse } from "../management/scope";
import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { derivative, smallImage } from "../websites/preview";
import { Store } from "../auth/store";
import { Cloud } from "./cloud";
import { inspect, type Upload } from "./files";
import {
  audit,
  objectId,
  pharmacy,
  stale,
  type Owner,
  type Scope,
} from "../management/scope";
import type { FileInfo, Kind } from "../../../../packages/types/management";
export type Parent = Kind | "profile" | "medicines";
const slots = {
  profile: ["logo"],
  medicines: ["photo"],
  licences: ["website", "certificate", "renewal", "support"],
  pharmacists: [
    "website",
    "photo",
    "registration",
    "qualification",
    "renewal",
    "support",
  ],
};
export function parent(kind: string): Parent {
  if (
    kind !== "profile" &&
    kind !== "licences" &&
    kind !== "pharmacists" &&
    kind !== "medicines"
  )
    throw new NotFoundException();
  return kind;
}
export async function files(
  db: Store,
  scope: Scope,
  kind: Parent,
  owners: string[],
  brief = false,
) {
  const rows = await db.assets
    .find({ ...scope, kind, owner: { $in: owners }, phase: "ATTACHED" })
    .select(brief ? "owner slot" : "owner slot filename mime bytes")
    .lean();
  const result = new Map<string, FileInfo[]>();
  for (const r of rows) {
    const id = r.owner.toString();
    const group = result.get(id) ?? [];
    group.push({
      id: r._id.toString(),
      slot: r.slot,
      filename: r.filename,
      mime: r.mime,
      bytes: r.bytes,
    });
    result.set(id, group);
  }
  return result;
}
@Injectable()
export class Media implements OnModuleInit, OnModuleDestroy {
  constructor(
    private db: Store,
    private cloud: Cloud,
  ) {}
  private timer?: NodeJS.Timeout;
  private busy = false;

  onModuleInit() {
    if (this.db.connection.name === "pharmora_test") return;
    this.timer = setInterval(() => {
      void this.sweep().catch(() => undefined);
    }, 60000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async sweep() {
    if (this.busy) return;
    this.busy = true;
    try {
      const now = new Date();
      const tasks = await this.db.assets
        .find({
          phase: { $in: ["DELETE", "STAGING", "DETACHED"] },
          retryAt: { $lte: now },
        })
        .select("tenantId pharmacyId")
        .limit(20)
        .lean();
      for (const task of tasks)
        await this.cleanup(
          {
            tenantId: String(task.tenantId),
            pharmacyId: String(task.pharmacyId),
          },
          String(task._id),
        );
    } finally {
      this.busy = false;
    }
  }
  async cleanup(s: Scope, id: string) {
    // ATTACHED rows are the sole live associations. Claim terminal work before touching storage.
    const row = await this.db.assets
      .findOneAndUpdate(
        {
          ...s,
          _id: id,
          phase: { $in: ["DELETE", "STAGING", "DETACHED"] },
          retryAt: { $lte: new Date() },
        },
        { $set: { phase: "DELETE", retryAt: new Date(Date.now() + 300000) } },
      )
      .select("key");
    if (!row) return;
    try {
      await this.cloud.drop(row.key);
      await this.db.assets.deleteOne({ ...s, _id: id, phase: "DELETE" });
    } catch {
      /* Durable retry on next sweep. */
    }
  }
  private async linked(
    o: Owner,
    kind: Parent,
    id: string,
    write = false,
    activeOnly = false,
  ) {
    const owner = kind === "profile" ? o.scope.pharmacyId : objectId(id);
    if (kind === "profile" && id !== "self" && id !== owner)
      throw new NotFoundException();
    const mutation = { $inc: { mediaRevision: 1 } };
    const query = {
      ...o.scope,
      _id: owner,
      ...(write || activeOnly ? { archivedAt: null } : {}),
    };
    const found =
      kind === "profile"
        ? write
          ? (await this.db.pharmacies.updateOne(pharmacy(o), mutation))
              .matchedCount
          : await this.db.pharmacies.exists(pharmacy(o))
        : kind === "medicines"
          ? write
            ? (await this.db.medicines.updateOne(query, mutation)).matchedCount
            : await this.db.medicines.exists(query)
          : write
            ? (await this.db[kind].updateOne(query, mutation)).matchedCount
            : await this.db[kind].exists(query);
    if (!found) throw new NotFoundException();
    return { ...o.scope, kind, owner };
  }
  async purpose(
    o: Owner,
    kind: Parent,
    id: string,
    slot: string,
    replace?: string,
  ) {
    if (!slots[kind].includes(slot)) throw new NotFoundException();
    const scope = await this.linked(o, kind, id, false, true);
    if (replace) objectId(replace);
    const previous = await this.db.assets
      .findOne({ ...scope, slot, phase: "ATTACHED" })
      .select("_id");
    if (previous?.id !== replace) throw stale();
    return ["media", kind, scope.owner, slot, replace ?? "new"].join("/");
  }
  async save(
    o: Owner,
    kind: Parent,
    id: string,
    slot: string,
    file: Upload,
    replace?: string,
  ) {
    if (!slots[kind].includes(slot)) throw new NotFoundException();
    if (replace) objectId(replace);

    const scope = await this.linked(o, kind, id);
    const previous = await this.db.assets
      .findOne({ ...scope, slot, phase: "ATTACHED" })
      .select("_id");
    if (previous?.id !== replace) throw stale();
    const { data, filename, mime, ext } = await inspect(
      file,
      !["website", "logo", "photo"].includes(slot),
      kind === "licences" && slot === "certificate",
      kind === "licences" && slot === "website" ? 1440 : 640,
    );
    // Only the dedicated owner-only website route gives publication consent.
    // Eligibility is evaluated on every public read, including after record edits.
    const thumbnail =
      slot === "website"
        ? await derivative(data, false, kind === "licences" ? 1440 : 600)
        : null;
    const variants = thumbnail
      ? {
          publicThumbnail: thumbnail,
          publicSmall: await smallImage(thumbnail),
          credentialApproval: "website",
        }
      : {};
    const key = this.cloud.key(o.scope, ext);
    const fresh = await this.db.assets.create({
      ...scope,
      slot,
      filename,
      mime,
      key,
      bytes: data.length,
      by: o.userId,
      phase: "STAGING",
      retryAt: new Date(Date.now() + 900000),
    });
    try {
      const providerId = await this.cloud.put(key, data);
      await this.db.connection.transaction(async () => {
        await this.linked(o, kind, id, true);
        const current = await this.db.assets
          .findOne({ ...scope, slot, phase: "ATTACHED" })
          .select("_id");
        if (current?.id !== replace) throw stale();
        if (thumbnail) {
          // Retire any old reviewed copy, never its private source.
          await this.db.assets.updateMany(
            {
              ...scope,
              phase: "ATTACHED",
              slot: kind === "licences" ? "certificate" : "photo",
            },
            {
              $set: {
                publicThumbnail: null,
                publicSmall: null,
                credentialApproval: null,
              },
            },
          );
        }
        if (current)
          await this.db.assets.updateOne(
            { ...scope, _id: current._id, phase: "ATTACHED" },
            { phase: "DELETE", retryAt: new Date() },
          );
        if (
          !(
            await this.db.assets.updateOne(
              { ...scope, _id: fresh._id, phase: "STAGING" },
              { ...variants, phase: "ATTACHED", providerId, retryAt: null },
            )
          ).matchedCount
        )
          throw stale();
        await audit(
          this.db,
          o,
          replace ? "MEDIA_REPLACED" : "MEDIA_ADDED",
          kind,
          scope.owner,
          [slot],
        );
      });
    } catch (e) {
      await this.db.assets
        .updateOne(
          {
            ...scope,
            _id: fresh._id,
            phase: { $in: ["DELETE", "STAGING"] },
          },
          { retryAt: new Date() },
        )
        .catch(() => undefined);
      await this.cleanup(o.scope, fresh.id).catch(() => undefined);
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException();
    }
    if (replace) void this.cleanup(o.scope, replace).catch(() => undefined);
    return { id: fresh.id, slot, filename, mime, bytes: data.length };
  }
  async visibility(
    o: Owner,
    kind: Parent,
    id: string,
    mediaId: string,
    show: boolean,
  ) {
    if (kind !== "licences" && kind !== "pharmacists")
      throw new NotFoundException();
    const query = {
      ...(await this.linked(o, kind, id)),
      _id: objectId(mediaId),
      slot: "website",
      phase: "ATTACHED" as const,
    };
    const image = await this.db.assets
      .findOne(query)
      .select("key bytes")
      .lean();
    if (!image) throw new NotFoundException();
    const thumbnail = show
      ? await derivative(
          await this.cloud.get(image.key, image.bytes),
          false,
          kind === "licences" ? 1440 : 600,
        )
      : null;
    const small = await smallImage(thumbnail);
    await this.db.connection.transaction(async () => {
      const scope = await this.linked(o, kind, id, true);
      const result = await this.db.assets.updateOne(
        {
          ...scope,
          _id: objectId(mediaId),
          slot: "website",
          phase: "ATTACHED",
        },
        {
          $set: {
            publicThumbnail: thumbnail,
            publicSmall: small,
            credentialApproval: show ? "website" : null,
          },
        },
      );
      if (!result.matchedCount) throw stale();
      await audit(this.db, o, "MEDIA_REPLACED", kind, scope.owner, [
        "website",
        show ? "image-approved" : "image-hidden",
      ]);
    });
  }
  async remove(
    o: Owner,
    kind: Parent,
    id: string,
    mediaId: string,
    input?: unknown,
  ) {
    const { removalId } = parse(
      z.strictObject({ removalId: z.uuid().optional() }),
      input ?? {},
    );
    await this.db.connection.transaction(async () => {
      const scope = await this.linked(o, kind, id, true);
      const filter = {
        ...scope,
        _id: objectId(mediaId),
        phase: "ATTACHED" as const,
      };
      const old = await this.db.assets.findOne(filter).select("slot");
      if (!old) throw new NotFoundException();
      const recoverable =
        ["logo", "website"].includes(old.slot) ||
        (kind === "medicines" && old.slot === "photo");
      await this.db.assets.updateOne(filter, {
        phase: recoverable ? "DETACHED" : "DELETE",
        removalId: recoverable ? removalId : null,
        retryAt: new Date(Date.now() + (recoverable ? 300000 : 0)),
      });
      await audit(this.db, o, "MEDIA_REMOVED", kind, scope.owner, [old.slot]);
    });
    void this.cleanup(o.scope, mediaId).catch(() => undefined);
  }
  async restore(
    o: Owner,
    kind: Parent,
    id: string,
    mediaId: string,
    input: unknown,
  ) {
    const { removalId } = parse(z.strictObject({ removalId: z.uuid() }), input);
    const scope = await this.linked(o, kind, id, false, true);
    const filter = {
      ...scope,
      _id: objectId(mediaId),
      phase: "DETACHED" as const,
      removalId,
    };
    const asset = await this.db.assets
      .findOne(filter)
      .select("key bytes slot retryAt");
    if (!asset?.retryAt || asset.retryAt <= new Date()) throw stale();
    await this.cloud.get(asset.key, asset.bytes).catch(() => {
      throw new ServiceUnavailableException();
    });
    await this.db.connection.transaction(async () => {
      await this.linked(o, kind, id, true);
      if (
        await this.db.assets.exists({
          ...scope,
          slot: asset.slot,
          phase: "ATTACHED",
        })
      )
        throw stale();
      if (
        !(
          await this.db.assets.updateOne(
            { ...filter, retryAt: { $eq: asset.retryAt, $gt: new Date() } },
            { phase: "ATTACHED", retryAt: null, removalId: null },
          )
        ).matchedCount
      )
        throw stale();
      await audit(this.db, o, "MEDIA_RESTORED", kind, scope.owner, [
        asset.slot,
      ]);
    });
  }
  async download(
    o: Owner,
    kind: Parent,
    id: string,
    mediaId: string,
    credential = false,
  ) {
    const scope = await this.linked(o, kind, id);
    const asset = await this.db.assets
      .findOne({ ...scope, _id: objectId(mediaId), phase: "ATTACHED" })
      .select("key bytes mime slot");
    if (
      !asset ||
      (credential &&
        !(
          kind === "licences"
            ? ["certificate", "renewal"]
            : kind === "pharmacists"
              ? ["registration", "qualification", "renewal"]
              : []
        ).includes(asset.slot))
    )
      throw new NotFoundException();
    const data = await this.cloud.get(asset.key, asset.bytes).catch(() => {
      throw new ServiceUnavailableException();
    });
    if (!["photo", "logo"].includes(asset.slot))
      await audit(this.db, o, "DOCUMENT_ACCESSED", kind, scope.owner, [
        asset.slot,
      ]);
    return { data, mime: asset.mime };
  }
}
