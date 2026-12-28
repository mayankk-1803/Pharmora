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
import { CurrentOwner, parse, type Owner } from "../management/scope";
import type { Upload } from "../media/files";
import { UploadCapacity } from "../media/module";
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
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/imports")
class ImportController {
  constructor(private service: Imports) {}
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
    @CurrentOwner() o: Owner,
    @Param("mode") mode: string,
    @UploadedFile() file: Upload,
  ) {
    return this.service.upload(o, mode, file);
  }
  @Get()
  @ApiOperation({ summary: "Import history by page and limit" })
  history(@CurrentOwner() o: Owner, @Query() q: unknown) {
    return this.service.history(o, q);
  }
  @Get("template/:format")
  @ApiOperation({ summary: "Download a blank stock sheet" })
  async template(@Param("format") format: string) {
    if (parse(z.enum(["xlsx", "csv"]), format) === "csv")
      return download(Buffer.from(fields.join(",") + "\r\n"), "inventory.csv");
    const book = new ExcelJS.Workbook(),
      sheet = book.addWorksheet("Inventory", {
        views: [{ state: "frozen", ySplit: 1 }],
      });
    sheet.columns = fields.map((header) => ({
      header,
      width: 20,
      style: { numFmt: "@" },
    }));
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    };
    return download(
      Buffer.from(await book.xlsx.writeBuffer()),
      "inventory.xlsx",
    );
  }
  @Get(":id")
  @ApiOperation({ summary: "Import status, counts and progress" })
  get(@CurrentOwner() o: Owner, @Param("id") id: string) {
    return this.service.get(o, id);
  }
  @Get(":id/preview")
  @ApiOperation({ summary: "Private review with proposed changes" })
  preview(@CurrentOwner() o: Owner, @Param("id") id: string) {
    return this.service.review(o, id);
  }
  @Patch(":id/mapping")
  @body(mapping)
  @ApiOperation({ summary: "Remap original columns and validate again" })
  map(@CurrentOwner() o: Owner, @Param("id") id: string, @Body() b: unknown) {
    return this.service.change(o, id, b);
  }
  @Patch(":id/rows/:number")
  @body(edit)
  @ApiOperation({ summary: "Replace or exclude one data row" })
  row(
    @CurrentOwner() o: Owner,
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
  approve(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return this.service.transition(o, id, b, "approve");
  }
  @Post(":id/apply")
  @body(action)
  @ApiOperation({ summary: "Queue approved changes for application" })
  apply(@CurrentOwner() o: Owner, @Param("id") id: string, @Body() b: unknown) {
    return this.service.transition(o, id, b, "apply");
  }
  @Post(":id/cancel")
  @body(action)
  @ApiOperation({ summary: "Discard staging before application begins" })
  cancel(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() b: unknown,
  ) {
    return this.service.transition(o, id, b, "cancel");
  }
  @Get(":id/report")
  @ApiOperation({ summary: "Download validation and application errors" })
  async report(@CurrentOwner() o: Owner, @Param("id") id: string) {
    return download(await this.service.report(o, id), "import-errors.csv");
  }
}
@Module({
  imports: [
    StoreModule,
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
