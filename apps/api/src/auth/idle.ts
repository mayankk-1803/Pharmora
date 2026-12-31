import { digest } from "../common/utilities/tokens";

export const idleMs = 30 * 60_000;
const warningMs = 2 * 60_000;
export const recentActivity = (now = Date.now()) => ({
  $expr: {
    $gt: [
      { $ifNull: ["$lastActivityAt", "$createdAt"] },
      new Date(now - idleMs),
    ],
  },
});
export const sessionScope = (family: string) => digest("idle:" + family);
export function clock(row: {
  sessionFamilyId: string;
  lastActivityAt?: Date | null;
  createdAt: Date;
  expiresAt: Date;
}) {
  const last = (row.lastActivityAt ?? row.createdAt).getTime();
  return {
    scope: sessionScope(row.sessionFamilyId),
    now: Date.now(),
    last,
    deadline: Math.min(last + idleMs, row.expiresAt.getTime()),
    warningMs,
    absolute: row.expiresAt.getTime(),
  };
}
