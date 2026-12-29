import { WorkspaceModule } from "./workspace/module";
import { ActivityModule } from "./activity/module";
import { PlatformModule } from "./platform/module";
import { QrModule } from "./qr/module";
import { PublishingModule } from "./publishing/module";
import { SmartImportModule } from "./imports/module";
import { StudioModule } from "./themes/module";
import { ComplianceModule } from "./compliance/module";
import { WebsiteModule } from "./websites/module";
import { CatalogueModule, InventoryModule } from "./inventory/module";
import { MediaModule } from "./media/module";
import { DashboardModule } from "./dashboard/module";
import "reflect-metadata";
import { OnboardingModule } from "./onboarding/module";
import { AuthModule } from "./auth/auth.module";
import { Module, ConsoleLogger } from "@nestjs/common";
import { NestFactory, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from "@nestjs/config";
import { EnvironmentModule } from "./config/environment";
import { HealthModule } from "./health/health";
import { configure } from "./common/http";
@Module({
  imports: [
    EnvironmentModule,
    WorkspaceModule,
    AuthModule,
    PlatformModule,
    ActivityModule,
    OnboardingModule,
    ComplianceModule,
    WebsiteModule,
    StudioModule,
    PublishingModule,
    QrModule,
    SmartImportModule,
    CatalogueModule,
    InventoryModule,
    DashboardModule,
    MediaModule,
    HealthModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new ConsoleLogger({ json: true }),
    bodyParser: false,
  });
  const c = app.get(ConfigService);
  configure(app, c.get("NODE_ENV") === "development");
  app.enableShutdownHooks();
  const host =
    c.get("NODE_ENV") === "production" && c.get("API_BIND_HOST") === "0.0.0.0"
      ? "0.0.0.0"
      : "127.0.0.1";
  await app.listen(c.getOrThrow<number>("PORT"), host);
}
if (require.main === module) void bootstrap();
