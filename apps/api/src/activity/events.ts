import type { Store } from "../auth/store";
import type { Owner, Scope } from "../management/scope";
export const topics = [
  "licences",
  "pharmacists",
  "inventory",
  "compliance",
  "imports",
  "publishing",
  "staff",
  "low",
  "out",
  "expiry",
] as const;
export type Topic = (typeof topics)[number];
export type Severity = "info" | "warning" | "critical";
const events = new Map<string, [Topic, Severity]>([
  ["STAFF_REVOKED", ["staff", "info"]],
  ["STAFF_INVITED", ["staff", "info"]],
  ["STAFF_ACCEPTED", ["staff", "info"]],
  ["STAFF_RESENT", ["staff", "info"]],
  ["IMPORT_COMPLETED", ["imports", "info"]],
  ["IMPORT_PARTIALLY_COMPLETED", ["imports", "warning"]],
  ["IMPORT_FAILED", ["imports", "critical"]],
  ["WEBSITE_PUBLISHED", ["publishing", "info"]],
  ["WEBSITE_UPDATED", ["publishing", "info"]],
  ["WEBSITE_ROLLED_BACK", ["publishing", "info"]],
  ["WEBSITE_UNPUBLISHED", ["publishing", "warning"]],
  ["ADMIN_WEBSITES_SUSPEND", ["publishing", "critical"]],
  ["ADMIN_WEBSITES_RESTORE", ["publishing", "info"]],
]);
export const recipient = (o: Owner) => ({ ...o.scope, userId: o.userId });
export const membership = (o: Owner) => ({
  userId: o.userId,
  tenantId: o.scope.tenantId,
  status: "ACTIVE" as const,
  role: "PHARMACY_OWNER" as const,
});
export async function owners(db: Store, scope: Scope) {
  const memberships = await db.memberships
    .find({
      tenantId: scope.tenantId,
      status: "ACTIVE",
      role: "PHARMACY_OWNER",
    })
    .select("userId mutedNotifications")
    .lean();
  const active = await db.users.distinct("_id", {
    _id: { $in: memberships.map((m) => m.userId) },
    status: "ACTIVE",
    emailVerifiedAt: { $ne: null },
  });
  const ids = new Set(active.map(String));
  return memberships
    .filter((m) => ids.has(String(m.userId)))
    .map((m) => ({
      scope,
      userId: String(m.userId),
      muted: m.mutedNotifications ?? [],
    }));
}
export async function notifyEvent(
  db: Store,
  scope: Scope,
  event: string,
  logId: string,
) {
  const info = events.get(event);
  if (!info) return;
  const [type, severity] = info;
  for (const owner of await owners(db, scope)) {
    if (owner.muted.includes(type)) continue;
    await db.notifications.updateOne(
      { ...recipient(owner), deduplicationKey: "event-" + logId },
      {
        $setOnInsert: {
          type,
          severity,
          messageKey: event,
          safeMetadata: { count: 1 },
          expiresAt: new Date(Date.now() + db.noticeDays * 86400000),
        },
      },
      { upsert: true },
    );
  }
}
