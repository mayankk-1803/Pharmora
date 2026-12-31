import {
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Req,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiTags,
  ApiOkResponse,
  ApiProperty,
} from "@nestjs/swagger";
import { Matches } from "class-validator";
import { Store, StoreModule } from "../auth/store";
import { Tenants, TenantsModule } from "../tenants/module";
import { CurrentUser, TenantRoles } from "../common/decorators/auth";
import type { Identity, AuthRequest } from "../common/types/auth";
export class Code {
  @ApiProperty() @Matches(/^[1-9]\d{5}$/) adminCode!: string;
}
class Choice extends Code {
  @ApiProperty() name!: string;
}
class Context extends Choice {
  @ApiProperty() pharmacyType!: string;
  @ApiProperty() location!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() websiteStatus!: string;
  @ApiProperty() onboardingStatus!: string;
}
@Injectable()
export class Pharmacies {
  constructor(
    private db: Store,
    private tenants: Tenants,
  ) {}
  async list(userId: string, authenticatedAt?: Date): Promise<Choice[]> {
    const owned = await this.tenants.owned(userId);
    const teams = await this.db.memberships
      .find({
        userId,
        status: "ACTIVE",
        role: { $in: ["STAFF", "PHARMACIST"] },
        pharmacyId: { $ne: null },
        $or: [
          { reauthenticateAfter: null },
          { reauthenticateAfter: { $lt: authenticatedAt ?? new Date(0) } },
        ],
      })
      .lean();
    const active = await this.db.tenants.distinct("_id", {
      _id: { $in: teams.map((t) => t.tenantId) },
      status: "ACTIVE",
    });
    return this.db.pharmacies
      .find({
        $or: [
          { tenantId: { $in: owned } },
          ...teams
            .filter((t) => active.some((a) => String(a) === String(t.tenantId)))
            .map((t) => ({ _id: t.pharmacyId, tenantId: t.tenantId })),
        ],
        status: "ACTIVE",
      })
      .select("name adminCode -_id")
      .sort({ name: 1 })
      .lean<Choice[]>();
  }
  async context(
    tenantId: string,
    adminCode: string,
    userId: string,
  ): Promise<Context> {
    const p = await this.db.pharmacies.findOne({
      tenantId,
      adminCode,
      status: "ACTIVE",
    });
    if (!p?.address) throw new NotFoundException();
    const website = await this.db.websites.findOne({
      tenantId,
      pharmacyId: p._id,
    });
    const u = await this.db.users.findById(userId);
    if (!website || !u) throw new NotFoundException();
    const {
      addressLine1,
      addressLine2,
      locality,
      city,
      district,
      state,
      pinCode,
      country,
    } = p.address;
    return {
      adminCode,
      name: p.name,
      slug: p.slug,
      pharmacyType: p.pharmacyType,
      location: [
        addressLine1,
        addressLine2,
        locality,
        city,
        district,
        state,
        pinCode,
        country,
      ]
        .filter(Boolean)
        .join(", "),
      websiteStatus: website.status,
      onboardingStatus: u.onboardingStatus,
    };
  }
}
@ApiTags("Pharmacies")
@ApiCookieAuth("pa")
@Controller("pharmacies")
class PharmacyController {
  constructor(private service: Pharmacies) {}
  @Get("me") @ApiOkResponse({ type: [Choice] }) mine(
    @CurrentUser() i: Identity,
  ) {
    return this.service.list(i.id, i.authenticatedAt);
  }
  @Get("admin-context/:adminCode")
  @TenantRoles("PHARMACY_OWNER")
  @ApiOkResponse({ type: Context })
  admin(@Req() r: AuthRequest, @Param() p: Code) {
    if (!r.authorizedTenantId) throw new NotFoundException();
    return this.service.context(
      r.authorizedTenantId,
      p.adminCode,
      r.identity.id,
    );
  }
}
@Module({
  imports: [StoreModule, TenantsModule],
  providers: [Pharmacies],
  controllers: [PharmacyController],
  exports: [Pharmacies],
})
export class PharmaciesModule {}
