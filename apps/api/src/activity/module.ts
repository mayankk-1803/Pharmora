import { Member, Permit } from "../management/scope";
import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Query,
  Req,
} from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import {
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
  ApiParam,
} from "@nestjs/swagger";
import { Store, StoreModule } from "../auth/store";
import { ComplianceModule } from "../compliance/module";
import { RedisModule } from "../redis/redis";
import { TenantRoles } from "../common/decorators/auth";
import { CurrentOwner, type Owner } from "../management/scope";
import { Notifications } from "./notifications";
import { Reports } from "./reports";
import { queue, Reminders } from "./reminders";
import { history } from "./history";
@ApiTags("Owner activity")
@ApiParam({ name: "adminCode", type: String })
@ApiCookieAuth("pa")
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode")
class ActivityController {
  constructor(
    private inbox: Notifications,
    private reports: Reports,
    private db: Store,
  ) {}
  @Get("notifications")
  @ApiOperation({ summary: "Owner inbox with severity and unread filters" })
  list(@CurrentOwner() o: Owner, @Query() q: unknown) {
    return this.inbox.inbox(o, q);
  }
  @Patch("notifications/preferences")
  @ApiOperation({
    summary: "Set muted reminder topics for this owner membership",
  })
  preferences(@CurrentOwner() o: Owner, @Body() b: unknown) {
    return this.inbox.preferences(o, b);
  }
  @Patch("notifications/:id/read")
  @ApiOperation({ summary: "Set notification read state, or mark all read" })
  mark(@CurrentOwner() o: Owner, @Param("id") id: string, @Body() b: unknown) {
    return this.inbox.mark(o, id, b);
  }
  @Get("analytics")
  @Permit("analytics")
  @ApiOperation({
    summary: "Daily counts within an inclusive India date range",
  })
  report(
    @Member() o: Owner,
    @Query() q: unknown,
    @Req() req: import("../common/types/auth").AuthRequest,
  ) {
    return this.reports.report(q, o, !!req.grants?.includes("inventory"));
  }
  @Get("analytics/website")
  website(@CurrentOwner() o: Owner, @Query() q: unknown) {
    return this.reports.website(o, q);
  }
  @Get("activity")
  @ApiOperation({ summary: "Scoped audit event summaries" })
  events(@CurrentOwner() o: Owner, @Query() q: unknown) {
    return history(this.db, o, q);
  }
}
@Module({
  imports: [
    StoreModule,
    RedisModule,
    ComplianceModule,
    BullModule.registerQueueAsync({
      name: queue,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        prefix: "pharmora-" + config.getOrThrow<string>("DB_NAME"),
      }),
    }),
  ],
  providers: [Reports, Notifications, Reminders],
  controllers: [ActivityController],
})
export class ActivityModule {}
