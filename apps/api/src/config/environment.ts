import { ConfigModule } from "@nestjs/config";
import { Module } from "@nestjs/common";
import { validate } from "./validate";
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, validate })] })
export class EnvironmentModule {}
