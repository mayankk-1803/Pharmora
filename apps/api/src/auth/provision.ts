import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { plainToInstance } from "class-transformer";
import { validateOrReject } from "class-validator";
import { AppModule } from "../main";
import { Register } from "./dto";
import { AuthService } from "./auth.service";
async function run() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const d = plainToInstance(Register, {
      email: process.env.ADMIN_EMAIL,
      fullName: process.env.ADMIN_NAME,
      password: process.env.ADMIN_PASSWORD,
      confirmPassword: process.env.ADMIN_PASSWORD,
    });
    await validateOrReject(d);
    await app.get(AuthService).register(d, true);
    console.log("Super-admin provisioned");
  } finally {
    await app.close();
  }
}
run().catch(() => {
  console.error(
    "Provisioning failed. Check configuration, input and duplicate accounts.",
  );
  process.exitCode = 1;
});
