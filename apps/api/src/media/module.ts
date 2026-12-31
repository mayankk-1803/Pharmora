import {
  Injectable,
  HttpException,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from "@nestjs/common";
import { finalize } from "rxjs";
import {
  Controller,
  Body,
  Module,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  UploadedFile,
  UseInterceptors,
  StreamableFile,
  Headers,
  HttpCode,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiCookieAuth,
  ApiBody,
  ApiConsumes,
  ApiTags,
  ApiHeader,
} from "@nestjs/swagger";
import { TenantRoles } from "../common/decorators/auth";
import { StoreModule } from "../auth/store";
import { CurrentOwner, type Owner } from "../management/scope";
import { Media, parent } from "./service";
import { documentLimit, type Upload } from "./files";
import { UploadIntents } from "./intents";
import { Cloud } from "./cloud";
// Bound multipart buffering before Multer reads the body.
@Injectable()
export class UploadCapacity implements NestInterceptor {
  private active = 0;
  intercept(_ctx: ExecutionContext, next: CallHandler) {
    if (this.active >= 3)
      throw new HttpException("Upload capacity reached", 429);
    this.active++;
    return next.handle().pipe(
      finalize(() => {
        this.active--;
      }),
    );
  }
}
@ApiTags("Private media")
@ApiCookieAuth("pa")
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/:kind/:id/media")
class MediaController {
  constructor(
    private media: Media,
    private intents: UploadIntents,
  ) {}
  @Post(":slot/intent")
  async intent(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("slot") slot: string,
    @Headers("x-replace") replace: string | undefined,
    @Body() body: unknown,
  ) {
    const purpose = await this.media.purpose(o, parent(k), id, slot, replace);
    return this.intents.issue(
      o,
      purpose,
      ["photo", "website", "logo"].includes(slot)
        ? "image"
        : slot === "certificate"
          ? "certificate"
          : "document",
      body,
    );
  }
  @Post(":slot/complete")
  @UseInterceptors(UploadCapacity)
  async complete(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("slot") slot: string,
    @Headers("x-replace") replace: string | undefined,
    @Body() body: unknown,
  ) {
    const kind = parent(k);
    const purpose = await this.media.purpose(o, kind, id, slot, replace);
    return this.intents.finish(o, purpose, body, (file) =>
      this.media.save(o, kind, id, slot, file, replace),
    );
  }
  @Post(":slot")
  @ApiHeader({
    name: "X-Replace",
    required: false,
    description: "Current asset ID for replacement",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @UseInterceptors(
    UploadCapacity,
    FileInterceptor("file", {
      limits: { fileSize: documentLimit + 1, files: 1, fields: 0, parts: 2 },
    }),
  )
  upload(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("slot") slot: string,
    @UploadedFile() file: Upload,
    @Headers("x-replace") replace?: string,
  ) {
    return this.media.save(o, parent(k), id, slot, file, replace);
  }
  @Patch(":mediaId/show")
  @HttpCode(204)
  show(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("mediaId") mediaId: string,
  ) {
    return this.media.visibility(o, parent(k), id, mediaId, true);
  }
  @Patch(":mediaId/hide")
  @HttpCode(204)
  hide(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("mediaId") mediaId: string,
  ) {
    return this.media.visibility(o, parent(k), id, mediaId, false);
  }
  @Patch(":mediaId/restore")
  @HttpCode(204)
  restore(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("mediaId") mediaId: string,
    @Body() input: unknown,
  ) {
    return this.media.restore(o, parent(k), id, mediaId, input);
  }
  @Delete(":mediaId")
  @HttpCode(204)
  remove(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("mediaId") mediaId: string,
    @Body() input: unknown,
  ) {
    return this.media.remove(o, parent(k), id, mediaId, input);
  }
  @Get(":mediaId")
  async download(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("mediaId") mediaId: string,
  ) {
    const { data, mime } = await this.media.download(o, parent(k), id, mediaId);
    return new StreamableFile(data, {
      type: mime,
      disposition: "attachment",
      length: data.length,
    });
  }
}
@Module({
  imports: [StoreModule],
  providers: [Media, Cloud, UploadIntents],
  exports: [Cloud, UploadIntents],
  controllers: [MediaController],
})
export class MediaModule {}
