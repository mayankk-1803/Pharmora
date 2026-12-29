import {
  Controller,
  Module,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Query,
  Param,
} from "@nestjs/common";
import { ApiTags, ApiCookieAuth, ApiParam, ApiBody } from "@nestjs/swagger";
import { StoreModule } from "../auth/store";
import { TenantRoles, CurrentUser } from "../common/decorators/auth";
import type { Identity } from "../common/types/auth";
import { CurrentOwner, type Owner } from "../management/scope";
import { RedisModule } from "../redis/redis";
import { MailModule } from "../mail/mail";
import { Staff } from "./staff";
import { Preferences } from "./settings";
const payload = (kind: "edit" | "settings" | "version" = "version") =>
  ApiBody({
    schema: {
      type: "object",
      required: [
        "revision",
        ...(kind === "edit"
          ? ["role", "permissions"]
          : kind === "settings"
            ? ["values"]
            : []),
      ],
      properties: {
        revision: { type: "integer", minimum: 0 },
        ...(kind === "settings"
          ? { values: { type: "object", additionalProperties: true } }
          : kind === "edit"
            ? {
                role: { type: "string", enum: ["STAFF", "PHARMACIST"] },
                permissions: { type: "array", items: { type: "string" } },
              }
            : {}),
      },
    },
  });
@ApiTags("Pharmacy staff and settings")
@ApiCookieAuth("pa")
@ApiParam({ name: "adminCode", type: String })
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode")
class TeamController {
  constructor(
    private staff: Staff,
    private prefs: Preferences,
  ) {}
  @Get("staff") list(@CurrentOwner() o: Owner, @Query() q: unknown) {
    return this.staff.list(o, q);
  }
  @Get("staff/summary") summary(@CurrentOwner() o: Owner) {
    return this.staff.summary(o);
  }
  @Get("staff/invitations") invites(
    @CurrentOwner() o: Owner,
    @Query() q: unknown,
  ) {
    return this.staff.list(o, q, true);
  }
  @Post("staff/invitations")
  @ApiBody({
    schema: {
      type: "object",
      required: ["email", "role", "permissions"],
      properties: {
        email: { type: "string", format: "email" },
        role: { type: "string", enum: ["STAFF", "PHARMACIST"] },
        permissions: { type: "array", items: { type: "string" } },
      },
    },
  })
  invite(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.staff.send(o, input);
  }
  @Post("staff/invitations/:id/resend") @payload() resendInvitation(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.staff.send(o, input, id);
  }
  @Delete("staff/invitations/:id") @payload() revokeInvitation(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.staff.revoke(o, id, input);
  }
  @Get("staff/:id") details(@CurrentOwner() o: Owner, @Param("id") id: string) {
    return this.staff.list(o, {}, false, id);
  }
  @Patch(["staff/:id", "staff/:id/permissions"]) @payload("edit") editStaff(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.staff.change(o, id, input, "edit");
  }
  @Post("staff/:id/suspend") @payload() suspendStaff(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.staff.change(o, id, input, "suspend");
  }
  @Post("staff/:id/reactivate") @payload() reactivateStaff(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.staff.change(o, id, input, "reactivate");
  }
  @Delete("staff/:id") @payload() removeStaff(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.staff.change(o, id, input, "remove");
  }
  @Get("preferences") async preferences(@CurrentOwner() o: Owner) {
    return (await this.prefs.read(o)).general;
  }
  @Get("settings") settings(@CurrentOwner() o: Owner) {
    return this.prefs.read(o);
  }
  @Patch(["settings/general", "preferences"]) @payload("settings") general(
    @CurrentOwner() o: Owner,
    @Body() input: unknown,
  ) {
    return this.prefs.save(o, "general", input);
  }
  @Patch("settings/inventory") @payload("settings") inventorySettings(
    @CurrentOwner() o: Owner,
    @Body() input: unknown,
  ) {
    return this.prefs.save(o, "inventory", input);
  }
  @Patch("settings/notifications") @payload("settings") notificationSettings(
    @CurrentOwner() o: Owner,
    @Body() input: unknown,
  ) {
    return this.prefs.save(o, "notifications", input);
  }
}
@ApiTags("Staff invitation")
@ApiCookieAuth("pa")
@Controller("auth/staff")
class AcceptanceController {
  constructor(private service: Staff) {}
  @Post("accept")
  @ApiBody({
    schema: {
      type: "object",
      required: ["token"],
      properties: { token: { type: "string", writeOnly: true } },
    },
  })
  acceptInvitation(@CurrentUser() i: Identity, @Body() input: unknown) {
    return this.service.accept(i.id, input);
  }
}
@Module({
  imports: [StoreModule, MailModule, RedisModule],
  controllers: [TeamController, AcceptanceController],
  providers: [Staff, Preferences],
})
export class WorkspaceModule {}
