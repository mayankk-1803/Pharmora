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
  async limit(key: string, max: number) {
    const count = await this.client.eval(
      "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
      1,
      key,
    );
    return Number(count) <= max;
  }
  async issueView(key: string, grant: string) {
    if ((await this.client.set(key, grant, "EX", 300, "NX")) !== "OK")
      throw Error("Ticket unavailable");
  }
  async claimView(key: string, event: string) {
    return this.client.eval(
      "local v=redis.call('GET',KEYS[1]); if v and redis.call('SET',KEYS[2],1,'NX','EX',300) then return v end; return nil",
      2,
      key,
      key + ":" + event,
    );
  }
  async audience(
    key: string,
    visitor: string,
    session: string,
    seconds: number,
  ) {
    await this.client
      .multi()
      .pfadd(key, visitor)
      .expire(key, seconds)
      .pfadd(key + ":sessions", session)
      .expire(key + ":sessions", seconds)
      .exec();
  }
  async estimates(keys: string[]) {
    const p = this.client.pipeline();
    for (const key of keys) p.pfcount(key);
    p.pfcount(...keys).pfcount(...keys.map((k) => k + ":sessions"));
    const rows = await p.exec();
    if (!rows || rows.some(([error]) => error)) return null;
    return rows.map(([, n]) => Number(n));
  }
  async reserveMailSlot(key: string) {
    return (await this.client.set(key, "1", "PX", 1100, "NX")) === "OK";
  }
  async ping() {
    try {
      return (await this.client.ping()) === "PONG";
    } catch {
      return false;
    }
  }
  async onModuleDestroy() {
    if (this.client.status === "ready")
      await this.client.quit().catch(() => this.client.disconnect());
    else this.client.disconnect();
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
