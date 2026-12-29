import { Member, Permit } from "../management/scope";
import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Module,
  applyDecorators,
} from "@nestjs/common";
import {
  ApiTags,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiTooManyRequestsResponse,
} from "@nestjs/swagger";
import { StoreModule } from "../auth/store";
import { RedisModule } from "../redis/redis";
import { WebsiteModule } from "../websites/module";
import { CurrentOwner, type Owner } from "../management/scope";
import { TenantRoles } from "../common/decorators/auth";
import { RuleCatalogue } from "./catalogue";
import { ComplianceService } from "./service";
const filters = (...extra: string[]) =>
  applyDecorators(
    ...["page", "limit", "category", "severity", "status", ...extra].map(
      (name) => ApiQuery({ name, required: false }),
    ),
  );
@ApiTags("Internal readiness")
@ApiCookieAuth("pa")
@ApiParam({ name: "adminCode", type: String })
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/compliance")
class ComplianceController {
  constructor(private service: ComplianceService) {}
  @Get("summary")
  @Permit("compliance")
  @ApiOperation({
    summary: "Current internal readiness and assessment coverage",
  })
  summary(@Member() o: Owner) {
    return this.service.summary(o);
  }
  @Get("rules")
  @Permit("compliance")
  @filters("q")
  @ApiOperation({
    summary: "Applicable rules, thresholds, versions and outcomes",
  })
  rules(@Member() o: Owner, @Query() q: unknown) {
    return this.service.rules(o, q);
  }
  @Get("findings")
  @Permit("compliance")
  @filters("q", "from", "to")
  @ApiOperation({
    summary: "Live recommendations filtered by due date in India",
  })
  findings(@Member() o: Owner, @Query() q: unknown) {
    return this.service.findings(o, q);
  }
  @Post("assess")
  @ApiOperation({ summary: "Save an internal readiness assessment" })
  @ApiBody({
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["idempotencyKey"],
      properties: { idempotencyKey: { type: "string", format: "uuid" } },
    },
  })
  @ApiTooManyRequestsResponse({ description: "Assessment cooldown" })
  assess(@CurrentOwner() o: Owner, @Body() body: unknown) {
    return this.service.assess(o, body);
  }
  @Get("reports")
  @Permit("compliance")
  @filters("from", "to")
  @ApiOperation({
    summary: "Assessment history by assessment date and recorded risks",
  })
  history(@Member() o: Owner, @Query() q: unknown) {
    return this.service.reports(o, q);
  }
  @Get("reports/:reportId")
  @Permit("compliance")
  @ApiOperation({
    summary: "Saved snapshot with rule versions and recommendations",
  })
  report(@Member() o: Owner, @Param("reportId") id: string) {
    return this.service.report(o, id);
  }
}
@Module({
  imports: [StoreModule, WebsiteModule, RedisModule],
  providers: [RuleCatalogue, ComplianceService],
  controllers: [ComplianceController],
  exports: [ComplianceService],
})
export class ComplianceModule {}
