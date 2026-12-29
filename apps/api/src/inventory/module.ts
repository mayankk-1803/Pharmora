import { hkdfSync } from "node:crypto";
import { ConfigService } from "@nestjs/config";
import type { Settings } from "../config/security";
import {
  Header,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Module,
  applyDecorators,
} from "@nestjs/common";
import {
  ApiOperation,
  ApiBody,
  ApiQuery,
  ApiTags,
  ApiCookieAuth,
  ApiParam,
} from "@nestjs/swagger";
import { z } from "zod";
import { StoreModule } from "../auth/store";
import { TenantRoles } from "../common/decorators/auth";
import { CurrentOwner, type Owner } from "../management/scope";
import { InventoryService, CatalogueService } from "./service";
import {
  attach,
  settings,
  medicine,
  batch,
  revision,
  history,
  paging,
  list,
  movement,
} from "./rules";
const body = (schema: z.ZodType) =>
  ApiBody({
    schema: z.toJSONSchema(schema, {
      target: "openapi-3.0",
      io: "input",
      unrepresentable: "any",
    }) as { type: "object" },
  });
const filters = (schema: z.ZodObject) =>
  applyDecorators(
    ...Object.keys(schema.shape).map((name) =>
      ApiQuery({ name, required: false }),
    ),
  );
@ApiTags("Medicine catalogue")
@ApiParam({ name: "adminCode", type: String })
@ApiCookieAuth("pa")
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/medicines")
class CatalogueController {
  constructor(private service: CatalogueService) {}
  @Get("")
  @ApiOperation({ summary: "Browse medicines" })
  @filters(list)
  list(@CurrentOwner() o: Owner, @Query() input: unknown) {
    return this.service.list(o, input);
  }
  @Post("")
  @ApiOperation({ summary: "Register medicine" })
  @body(medicine)
  create(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.service.save(o, input);
  }
  @Get(":id")
  @ApiOperation({ summary: "Read medicine" })
  detail(@CurrentOwner() o: Owner, @Param("id") id: string) {
    return this.service.read(o, id);
  }
  @Patch(":id")
  @ApiOperation({ summary: "Edit medicine" })
  @body(medicine.extend(revision.shape))
  edit(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.save(o, input, id);
  }
  @Post(":id/archive")
  @ApiOperation({ summary: "archive medicine" })
  @body(revision)
  archive(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.state(o, id, false, input);
  }
  @Post(":id/restore")
  @ApiOperation({ summary: "restore medicine" })
  @body(revision)
  restore(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.state(o, id, true, input);
  }
}
@Module({
  imports: [StoreModule],
  controllers: [CatalogueController],
  providers: [CatalogueService],
  exports: [CatalogueService],
})
export class CatalogueModule {}
@ApiTags("Inventory")
@ApiParam({ name: "adminCode", type: String })
@ApiCookieAuth("pa")
@TenantRoles("PHARMACY_OWNER")
@Controller("pharmacies/:adminCode/inventory")
class InventoryController {
  constructor(
    private service: InventoryService,
    private config: ConfigService,
  ) {}
  @Get("draft-key")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    summary: "Unlock local stock drafts for the current owner and pharmacy",
  })
  draftKey(@CurrentOwner() o: Owner) {
    const context = JSON.stringify([
      o.userId,
      o.scope.tenantId,
      o.scope.pharmacyId,
    ]);
    const key = hkdfSync(
      "sha256",
      this.config.getOrThrow<Settings>("security").secret,
      "pharmora:inventory-draft:v1",
      context,
      32,
    );
    return { key: Buffer.from(key).toString("base64") };
  }
  @Get("")
  @ApiOperation({ summary: "Browse stock" })
  @filters(list)
  list(@CurrentOwner() o: Owner, @Query() input: unknown) {
    return this.service.list(o, input);
  }
  @Get("summary")
  @ApiOperation({ summary: "Active stock counts" })
  summary(@CurrentOwner() o: Owner) {
    return this.service.summary(o.scope);
  }
  @Get("movements")
  @ApiOperation({ summary: "Pharmacy ledger" })
  @filters(history)
  ledger(@CurrentOwner() o: Owner, @Query() input: unknown) {
    return this.service.history(o, input);
  }
  @Post("")
  @ApiOperation({ summary: "Attach medicine" })
  @body(attach)
  attach(@CurrentOwner() o: Owner, @Body() input: unknown) {
    return this.service.add(o, input);
  }
  @Get(":id")
  @ApiOperation({ summary: "Inventory details" })
  detail(@CurrentOwner() o: Owner, @Param("id") id: string) {
    return this.service.read(o, id);
  }
  @Patch(":id")
  @ApiOperation({ summary: "Update settings" })
  @body(settings.extend(revision.shape))
  edit(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.edit(o, id, input);
  }
  @Post(":id/archive")
  @ApiOperation({ summary: "archive inventory" })
  @body(revision)
  archive(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.edit(o, id, input, "archive");
  }
  @Post(":id/restore")
  @ApiOperation({ summary: "restore inventory" })
  @body(revision)
  restore(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.edit(o, id, input, "restore");
  }
  @Get(":id/batches")
  @ApiOperation({ summary: "Batches by expiry" })
  @filters(paging)
  batches(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Query() input: unknown,
  ) {
    return this.service.batches(o, id, input);
  }
  @Post(":id/batches")
  @ApiOperation({ summary: "Register empty batch" })
  @body(batch)
  addBatch(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.saveBatch(o, id, input);
  }
  @Patch(":id/batches/:batchId")
  @ApiOperation({ summary: "Edit batch" })
  @body(batch.extend(revision.shape))
  editBatch(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
    @Param("batchId") batchId: string,
  ) {
    return this.service.saveBatch(o, id, input, batchId);
  }
  @Get(":id/movements")
  @ApiOperation({ summary: "Item ledger" })
  @filters(history)
  history(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Query() input: unknown,
  ) {
    return this.service.history(o, input, id);
  }
  @Post(":id/movements")
  @ApiOperation({ summary: "Post idempotent movement" })
  @body(movement)
  move(
    @CurrentOwner() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.move(o, id, input);
  }
}
@Module({
  imports: [StoreModule],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
