import { Traffic, observation } from "../activity/traffic";
import { RedisModule } from "../redis/redis";
import { z } from "zod";
import {
  Headers,
  Body,
  Post,
  HttpCode,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Query,
} from "@nestjs/common";
import {
  ApiTags,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
} from "@nestjs/swagger";
import { Public, TenantRoles } from "../common/decorators/auth";
import { StoreModule } from "../auth/store";
import { MediaModule } from "../media/module";
import { CurrentOwner, type Owner, parse } from "../management/scope";
import { WebsiteService, sections } from "./service";
import { DisplayService } from "./display";
@ApiTags("Published pharmacies")
@Controller("public/pharmacies")
class PublishedController {
  constructor(
    private sites: WebsiteService,
    private traffic: Traffic,
  ) {}
  @Public()
  @Post("activity/view")
  @HttpCode(204)
  @ApiOperation({ summary: "Record a validated public site event" })
  async visit(@Body() body: unknown, @Headers("user-agent") agent?: string) {
    if (
      !agent ||
      /bot|spider|crawl|headless|preview|lighthouse|curl|wget/i.test(agent)
    )
      return;
    const legacy = z.strictObject({ ticket: z.uuid() }).safeParse(body);
    await this.traffic.count(
      legacy.success
        ? { ...legacy.data, event: "view" }
        : parse(observation, body),
    );
  }
  @Public()
  @Get("index/slugs")
  @ApiOperation({ summary: "Published sitemap entries" })
  slugs(@Query() q: unknown) {
    return this.sites.sitemap(q);
  }
  @Public()
  @Get(":slug")
  @ApiOperation({ summary: "Published pharmacy homepage" })
  home(@Param("slug") slug: string, @Query() q: unknown) {
    const { source } = parse(
      z.strictObject({ source: z.literal("qr").optional() }),
      q,
    );
    return this.sites.render(slug, "home", {}, source === "qr");
  }
  @Public()
  @Get(":slug/:section")
  @ApiParam({
    name: "section",
    enum: ["medicines", "pharmacists", "licences", "about", "contact"],
  })
  page(
    @Param("slug") slug: string,
    @Param("section") section: string,
    @Query() q: unknown,
  ) {
    return this.sites.render(
      slug,
      parse(
        sections,
        section === "licences"
          ? "licence"
          : section === "pharmacists"
            ? "pharmacist"
            : section,
      ),
      q,
    );
  }
}
@ApiTags("Private website preview")
@ApiCookieAuth("pa")
@ApiParam({ name: "adminCode", type: String })
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/website")
class PreviewController {
  constructor(
    private sites: WebsiteService,
    private display: DisplayService,
  ) {}
  @Get("preview")
  preview(
    @CurrentOwner() owner: Owner,
    @Query() input: Record<string, unknown>,
  ) {
    const { section = "home", mediaVersion, ...query } = input;
    return this.sites.render(
      owner,
      parse(sections, section),
      query,
      false,
      parse(
        z
          .string()
          .regex(/^[0-9a-f]{24}$/)
          .optional(),
        mediaVersion,
      ),
    );
  }
  @Get("display")
  settings(@CurrentOwner() owner: Owner) {
    return this.display.settings(owner);
  }
  @Get("medicines")
  medicines(@CurrentOwner() owner: Owner, @Query() q: unknown) {
    return this.display.medicines(owner, q);
  }
  @Patch("medicines")
  visibility(@CurrentOwner() owner: Owner, @Body() body: unknown) {
    return this.display.visibility(owner, body);
  }
  @Get("choices")
  choices(@CurrentOwner() owner: Owner, @Query() q: unknown) {
    return this.display.choices(owner, q);
  }
  @Get("credential-status/:asset")
  credentialStatus(
    @CurrentOwner() owner: Owner,
    @Param("asset") asset: string,
  ) {
    return this.display.credentialStatus(owner, asset);
  }
  @Patch("image-preview")
  image(@CurrentOwner() owner: Owner, @Body() body: unknown) {
    return this.display.preview(owner, body);
  }
  @Patch("display")
  save(@CurrentOwner() owner: Owner, @Body() b: unknown) {
    return this.display.save(owner, b);
  }
}
@Module({
  imports: [StoreModule, MediaModule, RedisModule],
  controllers: [PublishedController, PreviewController],
  providers: [WebsiteService, DisplayService, Traffic],
  exports: [DisplayService],
})
export class WebsiteModule {}
