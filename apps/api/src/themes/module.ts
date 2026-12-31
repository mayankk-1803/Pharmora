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
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBody,
  ApiCookieAuth,
  ApiConsumes,
  ApiOperation,
  ApiConflictResponse,
  ApiParam,
} from "@nestjs/swagger";
import { FileInterceptor } from "@nestjs/platform-express";
import sharp from "sharp";
import { z } from "zod";
import { Store, StoreModule } from "../auth/store";
import { TenantRoles } from "../common/decorators/auth";
import {
  CurrentOwner,
  type Owner,
  parse,
  audit,
  stale,
  InputError,
} from "../management/scope";
import { MediaModule, UploadCapacity } from "../media/module";
import { UploadIntents } from "../media/intents";
import { Cloud } from "../media/cloud";
import { inspect, imageLimit, type Upload } from "../media/files";
import { presets, restore, readable, saveDto, resetDto } from "./design";
import type { Design, Images, Draft } from "../../../../packages/types/studio";

const slots = [
  "logo",
  "heroImage",
  "gallery1",
  "gallery2",
  "gallery3",
  "gallery4",
] as const;
@Injectable()
class Studio {
  constructor(
    private db: Store,
    private cloud: Cloud,
  ) {}
  private async target(o: Owner) {
    const site = await this.db.websites
      .findOne({
        ...o.scope,
        status: { $in: ["DRAFT", "PUBLISHED", "UNPUBLISHED", "SUSPENDED"] },
      })
      .select("themeId")
      .lean();
    if (!site) throw new NotFoundException();
    return { ...o.scope, _id: site.themeId };
  }
  async purpose(o: Owner, input: string) {
    const slot = parse(z.enum(slots), input);
    return "theme/" + (await this.target(o))._id + "/" + slot;
  }
  async current(o: Owner): Promise<Draft> {
    const row = await this.db.themes.findOne(await this.target(o)).lean();
    if (!row) throw new NotFoundException();
    const design = restore(row);
    const images: Images = {};
    for (const slot of slots) {
      if (!design[slot]) continue;
      const asset = await this.db.assets
        .findOne({
          ...o.scope,
          owner: row._id,
          kind: "theme",
          slot,
          _id: design[slot],
          phase: "ATTACHED",
        })
        .select("+publicThumbnail")
        .lean();
      if (asset?.publicThumbnail?.startsWith("data:image/webp;base64,"))
        images[slot] = asset.publicThumbnail;
    }
    return { revision: row.draftRevision ?? 0, design, images };
  }
  async upload(o: Owner, input: string, file: Upload) {
    const slot = parse(z.enum(slots), input);
    const owner = (await this.target(o))._id;
    const { data, mime, filename, ext } = await inspect(file, false);
    const thumb = await sharp(data)
      .resize({ width: slot === "logo" ? 192 : 640, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const src = "data:image/webp;base64," + thumb.toString("base64");
    const key = this.cloud.key(o.scope, ext);
    const asset = await this.db.assets.create({
      ...o.scope,
      owner,
      kind: "theme",
      slot,
      key,
      by: o.userId,
      filename,
      mime,
      bytes: data.length,
      phase: "STAGING",
      retryAt: new Date(Date.now() + 86400000),
      publicThumbnail: src,
    });
    const providerId = await this.cloud.put(key, data);
    const ready = await this.db.assets.updateOne(
      { ...o.scope, _id: asset._id, phase: "STAGING" },
      { $set: { providerId } },
    );
    if (!ready.matchedCount) throw stale();
    return { id: String(asset._id), src };
  }
  async write(o: Owner, revision: number, draft: Design, reset = false) {
    if (!readable(draft.footerBackground, draft.footerText))
      throw new InputError(
        "footerText",
        "Choose footer colours with at least 4.5:1 contrast.",
      );
    return this.db.connection.transaction(async () => {
      const target = await this.target(o);
      const previous = await this.db.themes
        .findOneAndUpdate(
          {
            ...target,
            ...(revision === 0
              ? {
                  $or: [
                    { draftRevision: 0 },
                    { draftRevision: { $exists: false } },
                  ],
                }
              : { draftRevision: revision }),
          },
          { $set: { draft, updatedBy: o.userId }, $inc: { draftRevision: 1 } },
          { returnDocument: "before" },
        )
        .lean();
      if (!previous) throw stale();
      const old = restore(previous);
      const images: Images = {};
      for (const slot of slots) {
        const filter = { ...o.scope, kind: "theme", owner: target._id, slot };
        if (draft[slot]) {
          const same = old[slot] === draft[slot];
          const asset = await this.db.assets
            .findOneAndUpdate(
              {
                ...filter,
                _id: draft[slot],
                providerId: { $type: "string" },
                ...(same
                  ? { phase: "ATTACHED" }
                  : {
                      $or: [
                        {
                          phase: "STAGING",
                          by: o.userId,
                          retryAt: { $gt: new Date() },
                        },
                        ...(!old[slot]
                          ? [
                              {
                                phase: {
                                  $in: [
                                    "ATTACHED" as const,
                                    "DETACHED" as const,
                                  ],
                                },
                                draftRemovedBy: o.userId,
                                draftRecoveryUntil: { $gt: new Date() },
                                publicationApproved: { $ne: false },
                              },
                            ]
                          : []),
                      ],
                    }),
              },
              {
                $set: { phase: "ATTACHED", retryAt: null },
                $unset: { draftRemovedBy: 1, draftRecoveryUntil: 1 },
              },
            )
            .select("+publicThumbnail")
            .lean();
          if (!asset?.publicThumbnail)
            throw new InputError(slot, "Image unavailable. Upload it again.");
          images[slot] = asset.publicThumbnail;
        }
        if (old[slot] && old[slot] !== draft[slot]) {
          const prior = {
            ...filter,
            _id: old[slot],
            phase: "ATTACHED" as const,
          };
          const until = new Date(Date.now() + 300000);
          const recover = !reset && !draft[slot];
          if (recover)
            await this.db.assets.updateOne(prior, {
              $set: { draftRemovedBy: o.userId, draftRecoveryUntil: until },
            });
          await this.db.assets.updateOne(
            { ...prior, publicationApproved: { $ne: true } },
            {
              $set: {
                phase: recover ? "DETACHED" : "DELETE",
                retryAt: recover ? until : new Date(),
              },
            },
          );
          if (recover)
            await audit(
              this.db,
              o,
              "MEDIA_REMOVED",
              "theme",
              String(old[slot]),
              [slot],
            );
        }
        if (!old[slot] && draft[slot])
          await audit(
            this.db,
            o,
            "THEME_IMAGE_ATTACHED",
            "theme",
            String(draft[slot]),
            [slot],
          );
      }
      await audit(
        this.db,
        o,
        reset ? "THEME_DRAFT_RESET" : "THEME_DRAFT_SAVED",
        "theme",
        String(target._id),
        Object.keys(draft).filter(
          (k) =>
            JSON.stringify(old[k as keyof Design]) !==
            JSON.stringify(draft[k as keyof Design]),
        ),
      );
      return { design: draft, revision: revision + 1, images };
    });
  }
}
const body = (schema: typeof saveDto | typeof resetDto) => {
  const json = z.toJSONSchema(schema, { target: "openapi-3.0" });
  return ApiBody({ schema: json as { type: "object" } });
};
@ApiTags("Website Studio")
@ApiCookieAuth("pa")
@ApiParam({ name: "adminCode", type: String })
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/theme")
class StudioController {
  constructor(
    private studio: Studio,
    private intents: UploadIntents,
  ) {}
  @Post("images/:slot/intent")
  async intent(
    @CurrentOwner() o: Owner,
    @Param("slot") slot: string,
    @Body() body: unknown,
  ) {
    return this.intents.issue(
      o,
      await this.studio.purpose(o, slot),
      "image",
      body,
    );
  }
  @Post("images/:slot/complete")
  @UseInterceptors(UploadCapacity)
  async complete(
    @CurrentOwner() o: Owner,
    @Param("slot") slot: string,
    @Body() body: unknown,
  ) {
    return this.intents.finish(
      o,
      await this.studio.purpose(o, slot),
      body,
      (file) => this.studio.upload(o, slot, file),
    );
  }
  @Get("presets")
  @ApiOperation({ summary: "Available theme defaults" })
  list() {
    return presets;
  }
  @Get()
  @ApiOperation({ summary: "Restore the current private draft" })
  current(@CurrentOwner() o: Owner) {
    return this.studio.current(o);
  }
  @Put("draft")
  @body(saveDto)
  @ApiOperation({ summary: "Replace draft at the expected revision" })
  @ApiConflictResponse({ description: "Reload the latest draft" })
  save(@CurrentOwner() o: Owner, @Body() input: unknown) {
    const { revision, design } = parse(saveDto, input);
    return this.studio.write(o, revision, design);
  }
  @Put("reset")
  @body(resetDto)
  @ApiOperation({ summary: "Restore preset defaults as a new draft revision" })
  @ApiConflictResponse({ description: "Reload the latest draft" })
  reset(@CurrentOwner() o: Owner, @Body() input: unknown) {
    const { revision, preset } = parse(resetDto, input);
    return this.studio.write(
      o,
      revision,
      presets.find((p) => p.preset === preset)!,
      true,
    );
  }
  @Post("images/:slot")
  @ApiParam({ name: "slot", enum: [...slots] })
  @ApiOperation({ summary: "Stage a private draft image for 24 hours" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file"],
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @UseInterceptors(
    UploadCapacity,
    FileInterceptor("file", {
      limits: { fileSize: imageLimit + 1, files: 1, fields: 0, parts: 2 },
    }),
  )
  upload(
    @CurrentOwner() o: Owner,
    @Param("slot") slot: string,
    @UploadedFile() file: Upload,
  ) {
    return this.studio.upload(o, slot, file);
  }
}
@Module({
  imports: [StoreModule, MediaModule],
  controllers: [StudioController],
  providers: [Studio],
})
export class StudioModule {}
