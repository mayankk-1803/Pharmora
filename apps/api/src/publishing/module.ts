import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";
import { z } from "zod";
import { StoreModule } from "../auth/store";
import { ComplianceModule } from "../compliance/module";
import { CurrentOwner, type Owner } from "../management/scope";
import { TenantRoles } from "../common/decorators/auth";
import { Publishing, confirm, publish, rename, revoke } from "./service";
const body = (schema: z.ZodType) =>
  ApiBody({
    schema: z.toJSONSchema(schema, {
      target: "openapi-3.0",
      io: "input",
      unrepresentable: "any",
    }) as { type: "object" },
  });
@ApiTags("Website publishing")
@ApiCookieAuth("pa")
@ApiParam({ name: "adminCode", type: String })
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/publishing")
class PublishingController {
  constructor(private service: Publishing) {}
  @Get("status")
  @ApiOperation({
    summary: "Lifecycle, pending changes and previous addresses",
  })
  status(@CurrentOwner() o: Owner) {
    return this.service.status(o);
  }
  @Get("readiness")
  @ApiOperation({
    summary: "Evaluate saved design, disclosures and active internal rules",
  })
  readiness(@CurrentOwner() o: Owner) {
    return this.service.readiness(o);
  }
  @Post("publish")
  @body(publish)
  @ApiOperation({
    summary: "Activate a reviewed draft or republish an unpublished site",
  })
  first(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.service.activate(o, "publish", input);
  }
  @Post("updates")
  @body(publish)
  @ApiOperation({ summary: "Publish reviewed changes to a live website" })
  update(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.service.activate(o, "updates", input);
  }
  @Post("unpublish")
  @body(confirm)
  @ApiOperation({ summary: "Disable public access without deleting history" })
  unpublish(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.service.unpublish(o, input);
  }
  @Get("versions")
  @ApiOperation({ summary: "Publication history, newest first" })
  @ApiQuery({ name: "page", required: false })
  @ApiQuery({ name: "limit", required: false })
  history(@CurrentOwner() o: Owner, @Query() q: unknown) {
    return this.service.history(o, q);
  }
  @Get("versions/:id")
  @ApiOperation({ summary: "Version details and current rollback eligibility" })
  detail(@CurrentOwner() o: Owner, @Param("id") id: string) {
    return this.service.details(o, id);
  }
  @Post("versions/:id/rollback")
  @body(publish)
  @ApiOperation({
    summary: "Create a new publication using a reviewed earlier design",
  })
  rollback(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.activate(o, "rollback", input, id);
  }
  @Post("versions/:id/revoke-image")
  @body(revoke)
  @ApiOperation({
    summary: "Withdraw approval of a Studio image across published versions",
  })
  image(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.revoke(o, id, input);
  }
  @Get("slug")
  @ApiQuery({ name: "slug" })
  @ApiOperation({
    summary: "Check a proposed address against current and previous names",
  })
  available(@CurrentOwner() _o: Owner, @Query() input: unknown) {
    return this.service.availability(input);
  }
  @Patch("slug")
  @body(rename)
  @ApiOperation({
    summary: "Change the public address and retain historical links",
  })
  rename(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.service.rename(o, input);
  }
}
@Module({
  imports: [StoreModule, ComplianceModule],
  providers: [Publishing],
  controllers: [PublishingController],
})
export class PublishingModule {}
