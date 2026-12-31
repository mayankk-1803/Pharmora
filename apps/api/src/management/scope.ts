import { notifyEvent } from "../activity/events";
import {
  SetMetadata,
  HttpException,
  ForbiddenException,
  createParamDecorator,
  type ExecutionContext,
} from "@nestjs/common";
import type { Store } from "../auth/store";
import type { AuthRequest } from "../common/types/auth";
import type { ZodType } from "zod";
export type Scope = { tenantId: string; pharmacyId: string };
export type Owner = { scope: Scope; userId: string };
export const CurrentOwner = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Owner => {
    const {
      identity,
      authorizedTenantId: tenantId,
      authorizedPharmacyId: pharmacyId,
      tenantRole,
    } = ctx.switchToHttp().getRequest<AuthRequest>();
    if (!tenantId || !pharmacyId || tenantRole !== "PHARMACY_OWNER")
      throw new ForbiddenException();
    return { scope: { tenantId, pharmacyId }, userId: identity.id };
  },
);
export class InputError extends HttpException {
  constructor(
    readonly field: string,
    readonly detail: string,
    status = 400,
    readonly code?: string,
    readonly targetId?: string,
  ) {
    super("Request rejected", status);
  }
}
export function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new InputError(
    issue.path.join(".") || "request",
    issue.code === "unrecognized_keys"
      ? "Remove unsupported fields."
      : issue.message,
  );
}
export function objectId(value: string) {
  if (!/^[a-f0-9]{24}$/.test(value))
    throw new InputError("id", "Invalid record identifier.");
  return value;
}
export async function audit(
  db: Store,
  o: Owner,
  event: string,
  resourceType: string,
  resourceId: string,
  fields?: string[],
) {
  const record = await db.logs.create({
    ...o.scope,
    userId: o.userId,
    event,
    resourceType,
    resourceId,
    fields,
  });
  await notifyEvent(db, o.scope, event, String(record._id));
  return record;
}
export function pharmacy({ scope: s }: Owner) {
  return { _id: s.pharmacyId, tenantId: s.tenantId, status: "ACTIVE" as const };
}
export const stale = () =>
  new InputError(
    "version",
    "This record has changed. Reload the latest version before saving.",
    409,
    "STALE_RECORD",
  );
export const Permit = (
  permission: import("../workspace/schema").Capability | "dashboard",
) => SetMetadata("capability", permission);
export const Member = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Owner => {
    const r = ctx.switchToHttp().getRequest<AuthRequest>();
    if (!r.authorizedTenantId || !r.authorizedPharmacyId || !r.tenantRole)
      throw new ForbiddenException();
    return {
      scope: {
        tenantId: r.authorizedTenantId,
        pharmacyId: r.authorizedPharmacyId,
      },
      userId: r.identity.id,
    };
  },
);
