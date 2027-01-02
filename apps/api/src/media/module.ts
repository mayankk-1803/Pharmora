import {
  diagnostic,
  Credentials,
  CredentialWorker,
  credentialQueue,
} from "./credentials";
import { BullModule } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import { RedisModule } from "../redis/redis";
import { credentialSuggestions, ScanFailure } from "../imports/extract";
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
import { InputError, CurrentOwner, type Owner } from "../management/scope";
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
    private credentials: Credentials,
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
    if (
      id === "draft" &&
      slot === "read" &&
      ["licences", "pharmacists"].includes(k)
    )
      return this.intents.issue(
        o,
        "read/" + k,
        k === "licences" ? "certificate" : "document",
        body,
      );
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
    if (
      id === "draft" &&
      slot === "read" &&
      ["licences", "pharmacists"].includes(k)
    )
      return this.intents.finish(o, "read/" + k, body, (file, intent) =>
        this.credentials.stage(o, k, intent, file),
      );
    const kind = parent(k);
    const purpose = await this.media.purpose(o, kind, id, slot, replace);
    return this.intents.finish(o, purpose, body, (file) =>
      this.media.save(o, kind, id, slot, file, replace),
    );
  }
  @Get("read/:intent")
  status(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("intent") intent: string,
  ) {
    if (id !== "draft" || !["licences", "pharmacists"].includes(k))
      throw new HttpException("Unavailable", 404);
    return this.credentials.status(o, k, intent);
  }
  @Post("read/:intent/retry")
  retry(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("intent") intent: string,
  ) {
    if (id !== "draft" || !["licences", "pharmacists"].includes(k))
      throw new HttpException("Unavailable", 404);
    return this.credentials.retry(o, k, intent);
  }
  @Post("attach/review")
  @UseInterceptors(UploadCapacity)
  async attach(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    if (k !== "licences" && k !== "pharmacists")
      throw new HttpException("Unavailable", 404);
    const slot = k === "licences" ? "certificate" : "registration";
    await this.media.purpose(o, k, id, slot);
    return this.intents.finish(o, "review/" + k, body, (file) =>
      this.media.save(o, k, id, slot, file),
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
  private reading = false;
  @Post(":mediaId/suggestions")
  @HttpCode(200)
  async suggestions(
    @CurrentOwner() o: Owner,
    @Param("kind") k: string,
    @Param("id") id: string,
    @Param("mediaId") mediaId: string,
  ) {
    if (this.reading) throw new HttpException("Busy", 429);
    this.reading = true;
    let phase = "retrieving",
      started = Date.now();
    try {
      const { data, mime } = await this.media.download(
        o,
        parent(k),
        id,
        mediaId,
        true,
      );
      diagnostic(phase, started);
      phase = "preparing";
      started = Date.now();
      try {
        const hits = await credentialSuggestions(
          data,
          mime,
          k === "licences",
          undefined,
          async (next) => {
            diagnostic(phase, started);
            started = Date.now();
            phase = next;
          },
        );
        diagnostic(phase, started, "none", hits.length);
        return hits;
      } catch (e) {
        diagnostic(
          phase,
          started,
          e instanceof ScanFailure ? e.category : "processing",
        );
        throw new InputError(
          "file",
          "Document scan unavailable.",
          400,
          e instanceof ScanFailure
            ? "SCAN_" + e.category.toUpperCase()
            : "SCAN_PROCESSING",
        );
      }
    } finally {
      this.reading = false;
    }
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
  imports: [
    StoreModule,
    RedisModule,
    BullModule.registerQueueAsync({
      name: credentialQueue,
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        prefix: "pharmora-" + c.getOrThrow<string>("DB_NAME"),
      }),
    }),
  ],
  providers: [Media, Cloud, UploadIntents, Credentials, CredentialWorker],
  exports: [Cloud, UploadIntents],
  controllers: [MediaController],
})
export class MediaModule {}
