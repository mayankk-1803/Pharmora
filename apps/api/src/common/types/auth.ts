import type { Request } from "express";
export type Platform = "USER" | "SUPER_ADMIN";
export type Tenant = "PHARMACY_OWNER" | "PHARMACIST" | "STAFF";
export interface Identity {
  id: string;
  sessionId: string;
  authenticatedAt?: Date;
  idle?: ReturnType<typeof import("../../auth/idle").clock>;
  platformRole: Platform;
}
export interface AuthRequest extends Request {
  identity: Identity;
  authorizedPharmacyId?: string;
  authorizedTenantId?: string;
  grants?: string[];
  tenantRole?: Tenant;
}
