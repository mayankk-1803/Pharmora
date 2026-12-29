import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { Store } from "../auth/store";
import { objectId, parse, stale, type Owner } from "../management/scope";
import { topics, recipient, membership } from "./events";
const list = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  severity: z.enum(["info", "warning", "critical"]).optional(),
  unread: z.literal("true").optional(),
});
@Injectable()
export class Notifications {
  constructor(private db: Store) {}
  async inbox(o: Owner, input: unknown) {
    const q = parse(list, input),
      scope = recipient(o),
      filter = {
        ...scope,
        ...(q.severity ? { severity: q.severity } : {}),
        ...(q.unread ? { readAt: null } : {}),
      };
    const unreadCount = this.db.notifications
      .countDocuments({ ...scope, readAt: null })
      .exec();
    const [items, total, unread, member] = await Promise.all([
      this.db.notifications
        .find(filter)
        .select(
          "type severity messageKey safeMetadata readAt createdAt resolvedAt",
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip((q.page - 1) * 12)
        .limit(12)
        .lean(),
      q.unread && !q.severity
        ? unreadCount
        : this.db.notifications.countDocuments(filter),
      unreadCount,
      this.db.memberships
        .findOne(membership(o))
        .select("mutedNotifications")
        .lean(),
    ]);
    return {
      items,
      total,
      unread,
      muted: member?.mutedNotifications ?? [],
      topics,
    };
  }
  async mark(o: Owner, id: string, input: unknown) {
    const { read } = parse(z.strictObject({ read: z.boolean() }), input);
    if (id === "all" && read)
      await this.db.notifications.updateMany(
        { ...recipient(o), readAt: null },
        { $set: { readAt: new Date() } },
      );
    else if (
      !(
        await this.db.notifications.updateOne(
          { ...recipient(o), _id: objectId(id) },
          { $set: { readAt: read ? new Date() : null } },
        )
      ).matchedCount
    )
      throw stale();
    return { ok: true };
  }
  async preferences(o: Owner, input: unknown) {
    const { muted } = parse(
      z.strictObject({ muted: z.array(z.enum(topics)).max(topics.length) }),
      input,
    );
    return this.db.connection.transaction(async () => {
      const result = await this.db.memberships.updateOne(membership(o), {
        $inc: { noticeVersion: 1 },
        $set: { mutedNotifications: [...new Set(muted)] },
      });
      if (!result.matchedCount) throw stale();
      if (result.modifiedCount)
        await this.db.logs.create({
          ...recipient(o),
          event: "NOTIFICATION_PREFERENCES_UPDATED",
          resourceType: "notifications",
        });
      return { ok: true };
    });
  }
}
