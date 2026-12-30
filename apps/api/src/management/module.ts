import {
  Controller,
  Module,
  Get,
  Patch,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiTags,
  ApiParam,
  ApiBody,
  ApiOperation,
  ApiQuery,
} from "@nestjs/swagger";
import { TenantRoles } from "../common/decorators/auth";
import { StoreModule } from "../auth/store";
import { CurrentOwner, type Owner } from "./scope";
import { Records, kind } from "./records";
import { Profiles } from "./profile";
import { schemas } from "./rules";
import { z } from "zod";
const fields = {
  type: "object",
  additionalProperties: { type: "string" },
} as const;
const version = { type: "integer", minimum: 0 } as const;
@ApiTags("Pharmacy management")
@ApiCookieAuth("pa")
@ApiParam({
  name: "adminCode",
  schema: { type: "string", pattern: "^[1-9][0-9]{5}$" },
})
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode")
class ManagementController {
  constructor(
    private profiles: Profiles,
    private records: Records,
  ) {}
  @Get("profile")
  profile(@CurrentOwner() o: Owner) {
    return this.profiles.read(o);
  }
  @Patch("profile")
  @ApiBody({
    schema: {
      type: "object",
      required: ["version"],
      properties: {
        version,
        fields,
        whatsappContact: {
          type: "object",
          required: ["enabled", "useBusiness", "version"],
          properties: {
            enabled: { type: "boolean" },
            useBusiness: { type: "boolean" },
            version,
          },
        },
        openingHours: { type: "array", items: { type: "object" } },
      },
    },
  })
  update(@CurrentOwner() o: Owner, @Body() body: unknown) {
    return this.profiles.update(o, body);
  }
  @Get(":kind")
  @ApiParam({ name: "kind", enum: ["licences", "pharmacists"] })
  @ApiQuery({ name: "page", required: false })
  @ApiQuery({ name: "limit", required: false })
  @ApiQuery({ name: "search", required: false })
  @ApiOperation({
    summary:
      "List records with category, status, archived, dateStatus, sortBy and sortOrder filters",
  })
  list(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Query() q: unknown,
  ) {
    return this.records.list(o, kind(k), q);
  }
  @Post(":kind")
  @ApiBody({
    schema: {
      oneOf: Object.values(schemas).map(
        (schema) =>
          z.toJSONSchema(schema, {
            io: "input",
            unrepresentable: "any",
            target: "openapi-3.0",
          }) as { type: "object" },
      ),
    },
  })
  add(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Body() body: unknown,
  ) {
    return this.records.write(o, kind(k), body);
  }
  @Get(":kind/:id")
  detail(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
  ) {
    return this.records.detail(o, kind(k), id);
  }
  @Patch(":kind/:id")
  @ApiBody({
    schema: {
      type: "object",
      required: ["version", "fields"],
      properties: { version, fields },
    },
  })
  edit(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.records.write(o, kind(k), body, id);
  }
  @Post(":kind/:id/:action")
  @HttpCode(200)
  @ApiParam({ name: "action", enum: ["archive", "restore", "set-primary"] })
  @ApiBody({
    schema: { type: "object", required: ["version"], properties: { version } },
  })
  act(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("action") action: string,
    @Body() body: unknown,
  ) {
    return this.records.act(o, kind(k), id, action, body);
  }
}
@Module({
  imports: [StoreModule],
  providers: [Records, Profiles],
  controllers: [ManagementController],
  exports: [Records],
})
export class ManagementModule {}
