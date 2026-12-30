import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Put,
  StreamableFile,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { z } from "zod";
import { Store, StoreModule } from "../auth/store";
import { TenantRoles } from "../common/decorators/auth";
import {
  audit,
  CurrentOwner,
  InputError,
  parse,
  pharmacy,
  stale,
  type Owner,
} from "../management/scope";
import { hash } from "../inventory/rules";
import { valid } from "../onboarding/identifiers";
import { checked, resolveImages } from "../publishing/configuration";
import type { Settings } from "../config/security";
import { defaults, formats, generate, save, settings } from "./rules";
import { poster, symbol } from "./render";
import type { QrStudio } from "../../../../packages/types/qr";

@Injectable()
class Studio {
  constructor(
    private db: Store,
    private config: ConfigService,
  ) {}
  private async read(o: Owner) {
    const p = await this.db.pharmacies
      .findOne(pharmacy(o))
      .select("name businessPhone businessEmail slug")
      .lean();
    const site = await this.db.websites
      .findOne(o.scope)
      .select(
        "status publishedAt currentVersionId publicationRevision qrPreferences qrRevision themeId",
      )
      .lean();
    if (
      !p ||
      !site ||
      !valid(p.slug) ||
      !(await this.db.tenants.exists({
        _id: o.scope.tenantId,
        status: "ACTIVE",
      }))
    )
      throw new NotFoundException();
    const origin = this.config.getOrThrow<Settings>("security").origin;
    const url = new URL("/" + p.slug, origin).href;
    const version =
      site.status === "PUBLISHED" &&
      site.publishedAt &&
      site.publishedAt <= new Date() &&
      site.currentVersionId
        ? await this.db.versions
            .findOne({
              ...o.scope,
              websiteId: site._id,
              _id: site.currentVersionId,
            })
            .select("publishedConfiguration draftRevision")
            .lean()
        : null;
    const design = checked(
      version?.publishedConfiguration,
      version?.draftRevision,
    );
    let logo: string | undefined;
    if (design) {
      if (design.logo)
        logo = (
          await resolveImages(
            this.db,
            o.scope,
            String(site.themeId),
            design,
            true,
          )
        ).logo;
      if (!logo) {
        const asset = await this.db.assets
          .findOne({
            ...o.scope,
            owner: p._id,
            kind: "profile",
            slot: "logo",
            phase: "ATTACHED",
            providerId: { $type: "string" },
          })
          .select("+publicThumbnail")
          .lean();
        if (
          asset?.publicThumbnail &&
          /^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/.test(
            asset.publicThumbnail,
          )
        )
          logo = asset.publicThumbnail;
      }
    }
    const identity = {
      url,
      name: p.name,
      logo,
      phone: p.businessPhone,
      email: p.businessEmail,
      primary: design?.primary ?? "#713B85",
      accent: design?.accent ?? "#D8B4FE",
    };
    const stamp = hash([
      o.scope,
      site.publicationRevision,
      site.currentVersionId,
      site.status,
      identity,
    ]);
    const prefs = settings.safeParse(site.qrPreferences);
    const studio: QrStudio = {
      name: p.name,
      status: site.status,
      url,
      logo,
      eligible: !!design,
      primary: design?.primary,
      revision: site.qrRevision ?? 0,
      settings: prefs.success ? prefs.data : defaults,
      stamp,
    };
    return { studio, identity };
  }
  async current(o: Owner) {
    return (await this.read(o)).studio;
  }
  async save(o: Owner, input: unknown) {
    const d = parse(save, input);
    return this.db.connection.transaction(async () => {
      const site = await this.db.websites.findOneAndUpdate(
        {
          ...o.scope,
          status: { $ne: "SUSPENDED" },
          $expr: { $eq: [{ $ifNull: ["$qrRevision", 0] }, d.revision] },
        },
        { $set: { qrPreferences: d.settings }, $inc: { qrRevision: 1 } },
        { timestamps: false },
      );
      if (!site) throw stale();
      await audit(this.db, o, "QR_SETTINGS_SAVED", "website", String(site._id));
      return { revision: d.revision + 1 };
    });
  }
  private active = 0;
  async render(
    o: Owner,
    input: unknown,
    format: "preview" | "svg" | "png" | "pdf",
  ) {
    const d = parse(generate, input);
    const { studio, identity } = await this.read(o);
    if (!studio.eligible)
      throw new InputError(
        "website",
        "Publish your website before generating QR assets.",
        409,
      );
    if (studio.stamp !== d.stamp) throw stale();
    if (this.active >= 2) throw new ServiceUnavailableException();
    this.active++;
    try {
      const code = symbol(identity.url + "?source=qr", d.settings);
      const output =
        format === "preview"
          ? {
              qr:
                "data:image/svg+xml;base64," +
                (await code.svg()).toString("base64"),
              poster:
                "data:image/png;base64," +
                (await poster(identity, d.settings, code, false)).toString(
                  "base64",
                ),
            }
          : format === "pdf"
            ? await poster(identity, d.settings, code, true)
            : format === "png"
              ? await code.draw(d.settings.size).encode("png")
              : await code.svg();
      const latest = await this.current(o);
      if (!latest.eligible || latest.stamp !== studio.stamp) throw stale();
      return output;
    } finally {
      this.active--;
    }
  }
}
const dto = (schema: z.ZodType) =>
  ApiBody({
    schema: z.toJSONSchema(schema, {
      target: "openapi-3.0",
      io: "input",
      unrepresentable: "any",
    }) as { type: "object" },
  });
@ApiCookieAuth("pa")
@ApiTags("QR Studio")
@ApiParam({ name: "adminCode", type: String })
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/qr")
class QrController {
  constructor(private studio: Studio) {}
  @Get()
  @ApiOperation({
    summary: "Read scoped preferences and publication eligibility",
  })
  read(@CurrentOwner() o: Owner) {
    return this.studio.current(o);
  }
  @Put()
  @dto(save)
  @ApiOperation({ summary: "Save appearance without changing publication" })
  save(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.studio.save(o, input);
  }
  @Post("preview")
  @dto(generate)
  @ApiOperation({ summary: "Generate private QR and poster previews" })
  preview(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.studio.render(o, input, "preview");
  }
  @Post("download/:format")
  @dto(generate)
  @ApiParam({ name: "format", enum: formats.options })
  @ApiOperation({ summary: "Download QR artwork or printable A4 poster" })
  async download(
    @CurrentOwner() o: Owner,
    @Param("format") raw: string,
    @Body() input: unknown,
  ) {
    const format = parse(formats, raw),
      result = await this.studio.render(o, input, format);
    if (!Buffer.isBuffer(result)) throw new ServiceUnavailableException();
    return new StreamableFile(result, {
      type: { png: "image/png", svg: "image/svg+xml", pdf: "application/pdf" }[
        format
      ],
      length: result.length,
      disposition:
        'attachment; filename="pharmora-' +
        (format === "pdf" ? "poster" : "qr") +
        "." +
        format +
        '"',
    });
  }
}
@Module({
  imports: [StoreModule],
  providers: [Studio],
  controllers: [QrController],
})
export class QrModule {}
