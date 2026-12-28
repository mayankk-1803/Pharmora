import {
  SetMetadata,
  createParamDecorator,
  ExecutionContext,
} from "@nestjs/common";
import type { Platform, Tenant, AuthRequest } from "../types/auth";
export const Public = () => SetMetadata("public", true);
export const PlatformRoles = (...roles: Platform[]) =>
  SetMetadata("platform", roles);
export const TenantRoles = (...roles: Tenant[]) => SetMetadata("tenant", roles);
export const CurrentUser = createParamDecorator(
  (_: unknown, c: ExecutionContext) =>
    c.switchToHttp().getRequest<AuthRequest>().identity,
);
