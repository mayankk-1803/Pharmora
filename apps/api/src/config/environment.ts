import { ConfigModule } from "@nestjs/config";
import { security } from "./security";
import { Module } from "@nestjs/common";
import { validate } from "./validate";
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (e) => ({ ...validate(e), security: security(e) }),
    }),
  ],
})
export class EnvironmentModule {}
