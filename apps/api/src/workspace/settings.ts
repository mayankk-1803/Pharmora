import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { Store } from "../auth/store";
import { audit, parse, stale, type Owner } from "../management/scope";
import { topics, membership } from "../activity/events";
import { initial, defaults, inventoryDefaults, general } from "./schema";
const version = z.int().nonnegative();
@Injectable()
export class Preferences {
  constructor(private db: Store) {}
  async read(o: Owner) {
    const [recent, prefs, inventory, member] = await Promise.all([
      this.db.logs
        .find({
          userId: o.userId,
          event: {
            $in: [
              "LOGIN",
              "LOGIN_FAILED",
              "PASSWORD_CHANGED",
              "PASSWORD_RESET",
              "SESSION_REVOKED",
              "SESSIONS_REVOKED",
              "LOGOUT",
            ],
          },
        })
        .select("event createdAt -_id")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      this.db.preferences.findOne({ ...o.scope, userId: o.userId }).lean(),
      this.db.workspaceSettings.findOne(o.scope).lean(),
      this.db.memberships
        .findOne(membership(o))
        .select("mutedNotifications noticeVersion")
        .lean(),
    ]);
    return {
      recent,
      general: {
        revision: prefs?.revision ?? 0,
        values: prefs ? general.parse(prefs.values) : initial,
      },
      inventory: {
        revision: inventory?.revision ?? 0,
        values: inventory
          ? inventoryDefaults.parse(inventory.inventory)
          : defaults,
      },
      notifications: {
        revision: member?.noticeVersion ?? 0,
        values: { muted: member?.mutedNotifications ?? [] },
      },
    };
  }
  async save(
    o: Owner,
    section: "general" | "inventory" | "notifications",
    input: unknown,
  ) {
    const { revision, values } = parse(
      z.strictObject({ revision: version, values: z.unknown() }),
      input,
    );
    try {
      return await this.db.connection.transaction(async () => {
        const match = { ...o.scope, revision },
          options = { upsert: revision === 0 };
        if (section === "general") {
          const data = parse(general, values);
          const result = await this.db.preferences.updateOne(
            { ...match, userId: o.userId },
            { $set: { values: data }, $inc: { revision: 1 } },
            options,
          );
          if (!result.modifiedCount && !result.upsertedCount) throw stale();
        } else if (section === "inventory") {
          const data = parse(inventoryDefaults, values);
          const result = await this.db.workspaceSettings.updateOne(
            match,
            { $set: { inventory: data }, $inc: { revision: 1 } },
            options,
          );
          if (!result.modifiedCount && !result.upsertedCount) throw stale();
        } else {
          const data = parse(
            z.strictObject({
              muted: z.array(z.enum(topics)).max(topics.length),
            }),
            values,
          );
          const result = await this.db.memberships.updateOne(
            { ...membership(o), noticeVersion: revision || { $in: [0, null] } },
            {
              $set: { mutedNotifications: [...new Set(data.muted)] },
              $inc: { noticeVersion: 1 },
            },
          );
          if (!result.modifiedCount) throw stale();
        }
        await audit(
          this.db,
          o,
          "SETTINGS_UPDATED",
          "settings",
          o.scope.pharmacyId,
          [section],
        );
        return { revision: revision + 1 };
      });
    } catch (e) {
      if (e instanceof Error && "code" in e && e.code === 11000) throw stale();
      throw e;
    }
  }
}
