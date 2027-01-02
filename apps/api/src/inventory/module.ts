import { Permit, Member } from "../management/scope";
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
import { type Owner } from "../management/scope";
import { InventoryService, CatalogueService } from "./service";
import {
  confirmation,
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
  @Permit("inventory")
  @ApiOperation({ summary: "Browse medicines" })
  @filters(list)
  list(@Member() o: Owner, @Query() input: unknown) {
    return this.service.list(o, input);
  }
  @Post("")
  @Permit("manage")
  @ApiOperation({ summary: "Register medicine" })
  @body(medicine)
  create(@Member() o: Owner, @Body() input: unknown) {
    return this.service.save(o, input);
  }
  @Get(":id")
  @Permit("inventory")
  @ApiOperation({ summary: "Read medicine" })
  detail(@Member() o: Owner, @Param("id") id: string) {
    return this.service.read(o, id);
  }
  @Patch(":id")
  @Permit("manage")
  @ApiOperation({ summary: "Edit medicine" })
  @body(medicine.extend(revision.shape))
  edit(@Member() o: Owner, @Param("id") id: string, @Body() input: unknown) {
    return this.service.save(o, input, id);
  }
  @Post(":id/archive")
  @Permit("manage")
  @ApiOperation({ summary: "archive medicine" })
  @body(revision)
  archive(@Member() o: Owner, @Param("id") id: string, @Body() input: unknown) {
    return this.service.state(o, id, false, input);
  }
  @Post(":id/restore")
  @Permit("manage")
  @ApiOperation({ summary: "restore medicine" })
  @body(revision)
  restore(@Member() o: Owner, @Param("id") id: string, @Body() input: unknown) {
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
  @Permit("inventory")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    summary: "Unlock local stock drafts for the current owner and pharmacy",
  })
  draftKey(@Member() o: Owner) {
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
  @Permit("inventory")
  @ApiOperation({ summary: "Browse stock" })
  @filters(list)
  list(@Member() o: Owner, @Query() input: unknown) {
    return this.service.list(o, input);
  }
  @Get("summary")
  @Permit("inventory")
  @ApiOperation({ summary: "Active stock counts" })
  summary(@Member() o: Owner) {
    return this.service.summary(o.scope);
  }
  @Get("movements")
  @Permit("inventory")
  @ApiOperation({ summary: "Pharmacy ledger" })
  @filters(history)
  ledger(@Member() o: Owner, @Query() input: unknown) {
    return this.service.history(o, input);
  }
  @Post("")
  @Permit("manage")
  @ApiOperation({ summary: "Attach medicine" })
  @body(attach)
  attach(@Member() o: Owner, @Body() input: unknown) {
    return this.service.add(o, input);
  }
  @Get(":id")
  @Permit("inventory")
  @ApiOperation({ summary: "Inventory details" })
  detail(@Member() o: Owner, @Param("id") id: string) {
    return this.service.read(o, id);
  }
  @Post("availability")
  @Permit("adjust")
  @body(confirmation)
  confirm(@Member() o: Owner, @Body() input: unknown) {
    return this.service.confirm(o, input);
  }
  @Patch(":id")
  @Permit("manage")
  @ApiOperation({ summary: "Update settings" })
  @body(settings.extend(revision.shape))
  edit(@Member() o: Owner, @Param("id") id: string, @Body() input: unknown) {
    return this.service.edit(o, id, input);
  }
  @Post(":id/archive")
  @Permit("manage")
  @ApiOperation({ summary: "archive inventory" })
  @body(revision)
  archive(@Member() o: Owner, @Param("id") id: string, @Body() input: unknown) {
    return this.service.edit(o, id, input, "archive");
  }
  @Post(":id/restore")
  @Permit("manage")
  @ApiOperation({ summary: "restore inventory" })
  @body(revision)
  restore(@Member() o: Owner, @Param("id") id: string, @Body() input: unknown) {
    return this.service.edit(o, id, input, "restore");
  }
  @Get(":id/batches")
  @Permit("inventory")
  @ApiOperation({ summary: "Batches by expiry" })
  @filters(paging)
  batches(
    @Member() o: Owner,
    @Param("id") id: string,
    @Query() input: unknown,
  ) {
    return this.service.batches(o, id, input);
  }
  @Post(":id/batches")
  @Permit("manage")
  @ApiOperation({ summary: "Register empty batch" })
  @body(batch)
  addBatch(
    @Member() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
  ) {
    return this.service.saveBatch(o, id, input);
  }
  @Patch(":id/batches/:batchId")
  @Permit("manage")
  @ApiOperation({ summary: "Edit batch" })
  @body(batch.extend(revision.shape))
  editBatch(
    @Member() o: Owner,
    @Param("id") id: string,
    @Body() input: unknown,
    @Param("batchId") batchId: string,
  ) {
    return this.service.saveBatch(o, id, input, batchId);
  }
  @Get(":id/movements")
  @Permit("inventory")
  @ApiOperation({ summary: "Item ledger" })
  @filters(history)
  history(
    @Member() o: Owner,
    @Param("id") id: string,
    @Query() input: unknown,
  ) {
    return this.service.history(o, input, id);
  }
  @Post(":id/movements")
  @Permit("adjust")
  @ApiOperation({ summary: "Post idempotent movement" })
  @body(movement)
  move(@Member() o: Owner, @Param("id") id: string, @Body() input: unknown) {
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
