import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Module,
  HttpCode,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiTags,
  ApiCreatedResponse,
} from "@nestjs/swagger";
import { Store, StoreModule } from "../auth/store";
import { TenantsModule } from "../tenants/module";
import { InitializeWebsite } from "../websites/initialize";
import { CurrentUser, PlatformRoles } from "../common/decorators/auth";
import type { Identity } from "../common/types/auth";
import { Status, Proposal, Result, IdentityInput, Draft, Finish } from "./dto";
import { Identifiers } from "./identifiers";
import { Onboarding } from "./service";
@ApiTags("Onboarding")
@ApiCookieAuth("pa")
@PlatformRoles("USER")
@Controller("onboarding")
class OnboardingController {
  constructor(
    private service: Onboarding,
    private db: Store,
    private ids: Identifiers,
  ) {}
  @Get("status")
  @ApiOkResponse({ type: Status })
  async status(@CurrentUser() i: Identity): Promise<Status> {
    const u = await this.db.users.findById(i.id).orFail();
    return { onboardingStatus: u.onboardingStatus };
  }
  @Get("draft") @ApiOkResponse({ type: Draft }) draft(
    @CurrentUser() i: Identity,
  ) {
    return this.service.read(i.id);
  }
  @Patch("draft") @ApiOkResponse({ type: Draft }) saveDraft(
    @CurrentUser() i: Identity,
    @Body() d: Draft,
  ) {
    return this.service.save(i.id, d);
  }
  @Post("slug-availability")
  @HttpCode(200)
  @ApiOkResponse({ type: Proposal })
  proposal(@Body() d: IdentityInput) {
    return this.ids.propose(d);
  }
  @Post("complete") @ApiCreatedResponse({ type: Result }) complete(
    @CurrentUser() i: Identity,
    @Body() d: Finish,
  ) {
    return this.service.complete(i.id, d.version);
  }
}
@Module({
  imports: [StoreModule, TenantsModule],
  providers: [Identifiers, Onboarding, InitializeWebsite],
  controllers: [OnboardingController],
})
export class OnboardingModule {}
