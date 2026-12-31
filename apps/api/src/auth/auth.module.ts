import {
  Module,
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Req,
  Res,
  Param,
  HttpCode,
} from "@nestjs/common";
import { ApiTags, ApiCookieAuth } from "@nestjs/swagger";
import { parseCookie } from "cookie";
import { APP_GUARD } from "@nestjs/core";
import type { Request, Response } from "express";
import {
  JwtAuthGuard,
  PlatformRolesGuard,
  TenantMembershipGuard,
  TenantRolesGuard,
} from "../common/guards/auth";
import { Public, PlatformRoles, CurrentUser } from "../common/decorators/auth";
import type { Identity } from "../common/types/auth";
import { StoreModule } from "./store";
import { PharmaciesModule } from "../pharmacies/module";
import { MailModule } from "../mail/mail";
import { RedisModule } from "../redis/redis";
import { AuthService } from "./auth.service";
import { Register, Login, Token, Change, Reset, Email } from "./dto";
const Reply = () => Res({ passthrough: true });
@ApiTags("Authentication")
@ApiCookieAuth("pa")
@Controller("auth")
class AuthController {
  constructor(private auth: AuthService) {}
  // Presence hints only. Guards still authenticate every protected request.
  @Public() @Get("session-state") state(@Req() request: Request) {
    const cookies = parseCookie(request.headers.cookie || "");
    return { access: !!cookies.pa, refresh: !!cookies.pr };
  }
  @Public() @Post("register") @HttpCode(202) register(@Body() d: Register) {
    return this.auth.register(d);
  }
  @Public() @Post("login") @HttpCode(200) login(
    @Body() d: Login,
    @Req() r: Request,
    @Reply() res: Response,
  ) {
    return this.auth.login(d, r, res);
  }
  @Public() @Post("refresh") @HttpCode(204) refresh(
    @Req() r: Request,
    @Reply() res: Response,
  ) {
    return this.auth.refresh(r, res);
  }
  @Post("activity") @HttpCode(200) activity(@CurrentUser() i: Identity) {
    return this.auth.activity(i);
  }
  @Get("idle") idle(@CurrentUser() i: Identity) {
    return i.idle;
  }
  @Get("me") async me(@CurrentUser() i: Identity) {
    return {
      ...(await this.auth.profile(i.id, i.authenticatedAt)),
      idle: i.idle,
    };
  }
  @PlatformRoles("SUPER_ADMIN") @Get("super-admin") admin() {
    return { authorized: true };
  }
  @Get("sessions") sessions(@CurrentUser() i: Identity) {
    return this.auth.sessions(i);
  }
  @Delete("sessions/:sessionId") @HttpCode(204) async revoke(
    @CurrentUser() i: Identity,
    @Param("sessionId") id: string,
    @Reply() res: Response,
  ) {
    await this.auth.revoke(i, id);
    if (i.sessionId === id) {
      this.auth.clear(res);
      res.setHeader("X-Session-Ended", "1");
    }
  }
  @Post("logout") @HttpCode(204) async logout(
    @CurrentUser() i: Identity,
    @Reply() res: Response,
  ) {
    await this.auth.revoke(i, i.sessionId, "LOGOUT");
    this.auth.clear(res);
  }
  @Post("logout-all") @HttpCode(204) async logoutAll(
    @CurrentUser() i: Identity,
    @Reply() res: Response,
  ) {
    await this.auth.revoke(i, undefined, "LOGOUT_ALL");
    this.auth.clear(res);
  }
  @Public() @Post("verify-email") @HttpCode(204) verify(@Body() d: Token) {
    return this.auth.verifyEmail(d.token);
  }
  @Public() @Post("resend-verification") @HttpCode(202) resend(
    @Body() d: Email,
  ) {
    return this.auth.issue(d.email, false);
  }
  @Public() @Post("forgot-password") @HttpCode(202) forgot(@Body() d: Email) {
    return this.auth.issue(d.email, true);
  }
  @Public() @Post("reset-password") @HttpCode(204) reset(@Body() d: Reset) {
    return this.auth.change(d);
  }
  @Post("change-password") @HttpCode(204) async change(
    @Body() d: Change,
    @CurrentUser() i: Identity,
    @Reply() res: Response,
  ) {
    await this.auth.change(d, i);
    this.auth.clear(res);
  }
}
@Module({
  imports: [StoreModule, PharmaciesModule, MailModule, RedisModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    ...[
      JwtAuthGuard,
      PlatformRolesGuard,
      TenantMembershipGuard,
      TenantRolesGuard,
    ].map((useClass) => ({ provide: APP_GUARD, useClass })),
  ],
  exports: [AuthService, StoreModule, MailModule],
})
export class AuthModule {}
