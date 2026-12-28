import { Public } from "../common/decorators/auth";
import {
  Module,
  Controller,
  Get,
  ServiceUnavailableException,
  Header,
} from "@nestjs/common";
import { ApiOkResponse, ApiServiceUnavailableResponse } from "@nestjs/swagger";
import { Database, DatabaseModule } from "../database/database";
import { RedisService, RedisModule } from "../redis/redis";
@Public()
@Controller("health")
export class HealthController {
  constructor(
    private database: Database,
    private redis: RedisService,
  ) {}
  @Get("live") live() {
    return { status: "ok" };
  }
  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ description: "All services ready" })
  @ApiServiceUnavailableResponse({ description: "Dependencies unavailable" })
  health() {
    return this.ready();
  }
  @Get("ready")
  @Header("Cache-Control", "no-store")
  @ApiServiceUnavailableResponse({ description: "Dependencies unavailable" })
  async ready() {
    const checks = await Promise.allSettled([
      this.database.ping(),
      this.redis.ping(),
    ]);
    if (!checks.every((r) => r.status === "fulfilled" && r.value))
      throw new ServiceUnavailableException();
    return this.live();
  }
}
@Module({
  imports: [DatabaseModule, RedisModule],
  controllers: [HealthController],
})
export class HealthModule {}
