import { Injectable, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import Redis from "ioredis";
function options(c: ConfigService) {
  return {
    host: c.getOrThrow<string>("REDIS_HOST"),
    port: c.getOrThrow<number>("REDIS_PORT"),
    family: 4,
  };
}
@Injectable()
export class RedisService {
  private client: Redis;
  constructor(c: ConfigService) {
    this.client = new Redis({
      ...options(c),
      commandTimeout: 1500,
      connectTimeout: 1500,
      maxRetriesPerRequest: 1,
    });
    this.client.on("error", () => {});
  }
  async ping() {
    try {
      return (await this.client.ping()) === "PONG";
    } catch {
      return false;
    }
  }
  onModuleDestroy() {
    this.client.disconnect();
  }
}
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({ connection: options(c) }),
    }),
  ],
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
