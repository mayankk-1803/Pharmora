import { sample, modeHeaders } from "./template";
import { Permit, Member } from "../management/scope";
import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { z } from "zod";
import ExcelJS from "exceljs";
import { FileInterceptor } from "@nestjs/platform-express";
import { TenantRoles } from "../common/decorators/auth";
import { StoreModule } from "../auth/store";
import { CatalogueModule, InventoryModule } from "../inventory/module";
import { RedisModule } from "../redis/redis";
import { parse, type Owner } from "../management/scope";
import type { Upload } from "../media/files";
import { UploadIntents } from "../media/intents";
import { MediaModule, UploadCapacity } from "../media/module";
import { limit } from "./extract";
import { action, approval, edit, fields, mapping, modes } from "./mapping";
import { Imports, queue } from "./service";
import { Planner } from "./planner";
import { ImportWorker } from "./worker";
const body = (schema: z.ZodType) =>
  ApiBody({
    schema: z.toJSONSchema(schema, {
      target: "openapi-3.0",
      io: "input",
      unrepresentable: "any",
    }) as { type: "object" },
  });
const download = (data: Buffer, name: string) =>
  new StreamableFile(data, {
    type: name.endsWith(".csv")
      ? "text/csv; charset=utf-8"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    disposition: 'attachment; filename="' + name + '"',
  });
@ApiCookieAuth("pa")
@ApiTags("Smart Import")
@ApiParam({ name: "adminCode", type: String })
@Permit("imports")
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/imports")
class ImportController {
  constructor(
    private service: Imports,
    private intents: UploadIntents,
  ) {}
  @Post("upload/:mode/intent")
  intent(
    @Member() o: Owner,
    @Param("mode") mode: string,
    @Body() body: unknown,
  ) {
    return this.intents.issue(
      o,
      "import/" + parse(modes, mode),
      "import",
      body,
    );
  }
  @Post("upload/:mode/complete")
  @UseInterceptors(UploadCapacity)
  complete(
    @Member() o: Owner,
    @Param("mode") mode: string,
    @Body() body: unknown,
  ) {
    return this.intents.finish(
      o,
      "import/" + parse(modes, mode),
      body,
      (file, id, repeat) => this.service.upload(o, mode, file, id, repeat),
    );
  }
  @Post("upload/:mode")
  @ApiOperation({ summary: "Stage a private inventory document" })
  @ApiParam({ name: "mode", enum: modes.options })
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
      limits: { fileSize: limit + 1, files: 1, fields: 0, parts: 2 },
    }),
  )
  upload(
    @Member() o: Owner,
    @Param("mode") mode: string,
    @UploadedFile() file: Upload,
  ) {
    return this.service.upload(o, mode, file);
  }
  @Get()
  @ApiOperation({ summary: "Import history by page and limit" })
  history(@Member() o: Owner, @Query() q: unknown) {
    return this.service.history(o, q);
  }
  @Get("template/:format")
  @ApiOperation({ summary: "Download a blank sheet or mode-specific sample" })
  async template(
    @Param("format") format: string,
    @Query("blank") blank?: string,
    @Query("mode") mode?: string,
  ) {
    const columns =
      mode === undefined ? fields : modeHeaders(parse(modes, mode));
    if (parse(z.enum(["xlsx", "csv"]), format) === "csv")
      return download(Buffer.from(columns.join(",") + "\r\n"), "inventory.csv");
    if (mode !== undefined && blank !== "1") {
      const selected = parse(modes, mode);
      return download(await sample(selected), "sample-" + selected + ".xlsx");
    }
    const book = new ExcelJS.Workbook(),
      sheet = book.addWorksheet("Inventory", {
        views: [{ state: "frozen", ySplit: 1 }],
      });
    sheet.columns = columns.map((header) => ({
      header,
      width: 20,
      style: { numFmt: "@" },
    }));
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF713B85" },
    };
    return download(
      Buffer.from(await book.xlsx.writeBuffer()),
      "inventory.xlsx",
    );
  }
  @Get(":id")
  @ApiOperation({ summary: "Import status, counts and progress" })
  get(@Member() o: Owner, @Param("id") id: string) {
    return this.service.details(o, id);
  }
  @Get(":id/preview")
  @ApiOperation({ summary: "Private review with proposed changes" })
  preview(@Member() o: Owner, @Param("id") id: string) {
    return this.service.review(o, id);
  }
  @Patch(":id/mapping")
  @body(mapping)
  @ApiOperation({ summary: "Remap original columns and validate again" })
  map(@Member() o: Owner, @Param("id") id: string, @Body() b: unknown) {
    return this.service.change(o, id, b);
  }
  @Patch(":id/rows/:number")
  @body(edit)
  @ApiOperation({ summary: "Replace or exclude one data row" })
  row(
    @Member() o: Owner,
    @Param("id") id: string,
    @Param("number") n: string,
    @Body() b: unknown,
  ) {
    return this.service.change(
      o,
      id,
      b,
      parse(z.coerce.number().int().min(1).max(100), n) - 1,
    );
  }
  @Post(":id/approve")
  @body(approval)
  @ApiOperation({ summary: "Approve reviewed revision without posting stock" })
  approve(@Member() o: Owner, @Param("id") id: string, @Body() b: unknown) {
    return this.service.transition(o, id, b, "approve");
  }
  @Post(":id/apply")
  @body(action)
  @ApiOperation({ summary: "Queue approved changes for application" })
  apply(@Member() o: Owner, @Param("id") id: string, @Body() b: unknown) {
    return this.service.transition(o, id, b, "apply");
  }
  @Post(":id/cancel")
  @body(action)
  @ApiOperation({ summary: "Discard staging before application begins" })
  cancel(@Member() o: Owner, @Param("id") id: string, @Body() b: unknown) {
    return this.service.transition(o, id, b, "cancel");
  }
  @Get(":id/report")
  @ApiOperation({ summary: "Download validation and application errors" })
  async report(@Member() o: Owner, @Param("id") id: string) {
    return download(await this.service.report(o, id), "import-errors.csv");
  }
}
@Module({
  imports: [
    StoreModule,
    MediaModule,
    CatalogueModule,
    InventoryModule,
    RedisModule,
    BullModule.registerQueueAsync({
      name: queue,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        prefix: "pharmora-" + config.getOrThrow<string>("DB_NAME"),
      }),
    }),
  ],
  controllers: [ImportController],
  providers: [Imports, Planner, ImportWorker],
})
export class SmartImportModule {}
