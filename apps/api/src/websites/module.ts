import { Traffic } from "../activity/traffic";
import { RedisModule } from "../redis/redis";
import { z } from "zod";
import {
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
  @ApiOperation({ summary: "Redeem a single published page impression" })
  async visit(@Body() body: unknown) {
    const data = parse(z.strictObject({ ticket: z.uuid() }), body);
    await this.traffic.count(data.ticket);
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
    const { section = "home", ...query } = input;
    return this.sites.render(owner, parse(sections, section), query);
  }
  @Get("display")
  settings(@CurrentOwner() owner: Owner) {
    return this.display.settings(owner);
  }
  @Get("choices")
  choices(@CurrentOwner() owner: Owner, @Query() q: unknown) {
    return this.display.choices(owner, q);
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
