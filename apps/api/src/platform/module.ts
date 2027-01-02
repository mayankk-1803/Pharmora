import { Assistance } from "../platform/assistance";
import { Reports } from "../activity/reports";
import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  Query,
  Module,
  Injectable,
  UseGuards,
  NotFoundException,
  type ExecutionContext,
  type OnModuleInit,
  applyDecorators,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiTags,
  ApiHeader,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import { z } from "zod";
import { Store, StoreModule } from "../auth/store";
import { DatabaseModule } from "../database/database";
import { RedisModule } from "../redis/redis";
import { CurrentUser, PlatformRoles } from "../common/decorators/auth";
import type { Identity, AuthRequest } from "../common/types/auth";
import { parse, objectId } from "../management/scope";
import { Actions } from "./actions";
import { Directory } from "./directory";
import {
  search,
  sections,
  directory,
  resource,
  revision,
  action,
} from "./input";
@Injectable()
class PlatformRoute implements OnModuleInit {
  constructor(
    private config: ConfigService,
    private db: Store,
  ) {}
  private code() {
    return this.config.getOrThrow<string>("SUPER_ADMIN_ROUTE_CODE");
  }
  async onModuleInit() {
    if (await this.db.pharmacies.exists({ adminCode: this.code() }))
      throw Error("Platform route conflicts with a pharmacy identifier");
  }
  canActivate(context: ExecutionContext) {
    if (
      context.switchToHttp().getRequest<AuthRequest>().headers[
        "x-platform-code"
      ] !== this.code()
    )
      throw new NotFoundException();
    return true;
  }
}
const input = (schema: z.ZodType) =>
  ApiBody({
    schema: z.toJSONSchema(schema, {
      target: "openapi-3.0",
      io: "input",
      unrepresentable: "any",
    }) as { type: "object" },
  });
@ApiCookieAuth("pa")
@ApiHeader({ name: "X-Platform-Code", required: true })
@ApiTags("Platform administration")
@PlatformRoles("SUPER_ADMIN")
@UseGuards(PlatformRoute)
@Controller("admin")
class PlatformController {
  constructor(
    private assist: Assistance,
    private data: Directory,
    private reports: Reports,
    private actions: Actions,
  ) {}
  @Get("assistance") queue(@CurrentUser() actor: Identity) {
    return this.assist.queue(actor.id);
  }
  @Post("assistance") respond(
    @CurrentUser() actor: Identity,
    @Body() body: unknown,
  ) {
    return this.assist.reply(actor.id, body);
  }
  @Get("catalogue") catalogue(@Query() q: unknown) {
    return this.assist.search(q);
  }
  @Post("catalogue") manage(
    @CurrentUser() actor: Identity,
    @Body() body: unknown,
  ) {
    return this.assist.manage(actor.id, body);
  }
  @Get("analytics")
  @ApiOperation({
    summary: "Aggregate platform activity by India business date",
  })
  analytics(@Query() q: unknown) {
    return this.reports.report(q);
  }
  @Get("overview")
  @ApiOperation({ summary: "Platform counts and recent activity" })
  overview() {
    return this.data.overview();
  }
  @Get("health")
  @ApiOperation({ summary: "Database and Redis availability" })
  health() {
    return this.data.health();
  }
  @Get(":section")
  @ApiOperation({ summary: "Paginated platform directory or rule history" })
  @ApiParam({ name: "section", enum: [...sections] })
  @applyDecorators(
    ...Object.keys(search.shape).map((name) =>
      ApiQuery({ name, required: false }),
    ),
  )
  list(@Param("section") section: string, @Query() query: unknown) {
    return this.data.list(parse(directory, section), parse(search, query));
  }
  @Post("compliance-rules/:id/revisions")
  @ApiOperation({ summary: "Append a new internal checklist rule revision" })
  @input(revision)
  revise(
    @CurrentUser() actor: Identity,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.actions.revise(actor, objectId(id), parse(revision, body));
  }
  @Post(":resource/:id/actions")
  @ApiParam({ name: "resource", enum: [...resource.options] })
  @ApiOperation({
    summary:
      "Apply a confirmed administrative status change or revoke sessions",
  })
  @input(action)
  change(
    @CurrentUser() actor: Identity,
    @Param("resource") kind: string,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return this.actions.change(
      actor,
      parse(resource, kind),
      objectId(id),
      parse(action, body),
    );
  }
}
@Module({
  imports: [StoreModule, DatabaseModule, RedisModule],
  controllers: [PlatformController],
  providers: [Assistance, Reports, Actions, Directory, PlatformRoute],
})
export class PlatformModule {}
