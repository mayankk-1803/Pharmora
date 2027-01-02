import { Assistance } from "../platform/assistance";
import { Post, Body } from "@nestjs/common";
import { Permit, Member, type Owner } from "../management/scope";
import { Insights } from "./insights";
import { Query } from "@nestjs/common";
import { ComplianceModule } from "../compliance/module";
import { InventoryModule } from "../inventory/module";
import { ManagementModule } from "../management/module";
import {
  Controller,
  ForbiddenException,
  Get,
  Module,
  Param,
  Req,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
  ApiOkResponse,
  ApiProperty,
  ApiTags,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { StoreModule } from "../auth/store";
import { TenantRoles } from "../common/decorators/auth";
import type { AuthRequest } from "../common/types/auth";
import { Code } from "../pharmacies/module";
import { DashboardService } from "./service";
import type { Dashboard } from "../../../../packages/types/dashboard";

class PharmacyInfo implements DashboardPharmacy {
  @ApiProperty() name!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() adminCode!: string;
  @ApiProperty() pharmacyType!: string;
  @ApiProperty() address!: string;
  @ApiProperty() businessPhone!: string;
  @ApiProperty() businessEmail!: string;
  @ApiProperty({ enum: ["COMPLETED"] }) onboardingStatus!: "COMPLETED";
  @ApiProperty() profileComplete!: boolean;
}
type DashboardPharmacy = Dashboard["pharmacy"];
class Site {
  @ApiProperty({ enum: ["DRAFT", "PUBLISHED", "UNPUBLISHED", "SUSPENDED"] })
  status!: NonNullable<Dashboard["website"]>["status"];
  @ApiProperty() publicPath!: string;
  @ApiProperty({ type: String, nullable: true }) theme!: string | null;
  @ApiProperty({ type: String, nullable: true, format: "date-time" })
  updatedAt!: string | null;
  @ApiProperty({ type: String, nullable: true, format: "date-time" })
  publishedAt!: string | null;
}
class Item {
  @ApiProperty() label!: string;
  @ApiProperty({ enum: ["Completed", "Pending", "Unavailable"] }) state!:
    "Completed" | "Pending" | "Unavailable";
}
class Setup {
  @ApiProperty() completed!: number;
  @ApiProperty() total!: number;
  @ApiProperty() percentage!: number;
  @ApiProperty({ type: [Item] }) items!: Item[];
}
class Activity {
  @ApiProperty() description!: string;
  @ApiProperty({ format: "date-time" }) at!: string;
}
class DashboardDto implements Dashboard {
  @ApiProperty({ type: Object }) summary!: Dashboard["summary"];
  @ApiProperty({ type: Object }) completion!: Dashboard["completion"];
  @ApiProperty({ type: String, nullable: true }) logo!: string | null;
  @ApiProperty() pharmacy!: PharmacyInfo;
  @ApiProperty({ type: Site, nullable: true }) website!: Site | null;
  @ApiProperty() setup!: Setup;
  @ApiProperty({
    type: Object,
    example: {
      inventory: {
        available: true,
        count: 0,
        inStock: 0,
        low: 0,
        out: 0,
        soon: 0,
        expired: 0,
        lastUpdate: null,
      },
      compliance: {
        overallScore: null,
        assessmentCoverage: null,
        readinessStatus: "Incomplete",
        critical: 0,
        outstanding: 0,
        upcoming: 0,
        licenceExpiries: 0,
        registrationExpiries: 0,
        lastAssessment: null,
      },
    },
  })
  metrics!: Dashboard["metrics"];
  @ApiProperty({ type: [Activity] }) recentActivity!: Activity[];
}
@ApiTags("Owner dashboard")
@ApiCookieAuth("pa")
@Controller("pharmacies")
class DashboardController {
  constructor(
    private assist: Assistance,
    private service: DashboardService,
    private charts: Insights,
  ) {}
  @Get(":adminCode/dashboard/catalogue")
  @TenantRoles("PHARMACY_OWNER")
  catalogue(@Query() q: unknown) {
    return this.assist.search(q);
  }
  @Get(":adminCode/dashboard/assistance")
  @TenantRoles("PHARMACY_OWNER")
  history(@Member() o: Owner) {
    return this.assist.history(o);
  }
  @Post(":adminCode/dashboard/assistance") @TenantRoles("PHARMACY_OWNER") help(
    @Member() o: Owner,
    @Body() body: unknown,
  ) {
    return this.assist.owner(o, body);
  }
  @Get(":adminCode/dashboard/analytics")
  @ApiQuery({ name: "from", type: String })
  @ApiQuery({ name: "to", type: String })
  @TenantRoles("PHARMACY_OWNER")
  analytics(@Member() o: Owner, @Query() q: unknown) {
    return this.charts.series(o, q);
  }
  @Get(":adminCode/dashboard/inventory-overview")
  @TenantRoles("PHARMACY_OWNER")
  overview(@Member() o: Owner) {
    return this.charts.overview(o);
  }
  @Get(":adminCode/dashboard")
  @Permit("dashboard")
  @TenantRoles("PHARMACY_OWNER")
  @ApiParam({
    name: "adminCode",
    schema: { type: "string", pattern: "^[1-9][0-9]{5}$" },
  })
  @ApiUnauthorizedResponse({ description: "Verified session required" })
  @ApiForbiddenResponse({ description: "Workspace unavailable" })
  @ApiOkResponse({ type: DashboardDto })
  read(@Req() r: AuthRequest, @Param() p: Code) {
    if (!r.authorizedTenantId) throw new ForbiddenException();
    return this.service.workspace(
      {
        scope: {
          tenantId: r.authorizedTenantId,
          pharmacyId: r.authorizedPharmacyId!,
        },
        userId: r.identity.id,
      },
      p.adminCode,
      r.tenantRole!,
      r.grants ?? [],
    );
  }
}
@Module({
  imports: [StoreModule, ComplianceModule, InventoryModule, ManagementModule],
  controllers: [DashboardController],
  providers: [Assistance, DashboardService, Insights],
})
export class DashboardModule {}
