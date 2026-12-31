import { InputError } from "../management/scope";
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
  ValidationPipe,
} from "@nestjs/common";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import helmet from "helmet";
@Catch()
class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const status = error instanceof HttpException ? error.getStatus() : 500;
    res.setHeader("Cache-Control", "no-store");
    const code =
      error instanceof InputError ? (error.code ?? "INVALID_INPUT") : undefined;
    if (status >= 500)
      Logger.error(
        {
          requestId: res.getHeader("X-Request-Id"),
          status,
          category:
            code ?? (error instanceof HttpException ? "SERVICE" : "UNEXPECTED"),
        },
        "HTTP",
      );
    res.status(status).json({
      statusCode: status,
      ...(error instanceof InputError
        ? {
            field: error.field,
            detail: error.detail,
            code,
            ...(error.targetId && /^[a-f0-9]{24}$/.test(error.targetId)
              ? { targetId: error.targetId }
              : {}),
          }
        : {}),
      message:
        status === 503
          ? "Service unavailable"
          : status >= 500
            ? "Internal server error"
            : "Request rejected",
      requestId: res.getHeader("X-Request-Id"),
    });
  }
}
export function configure(app: NestExpressApplication, development: boolean) {
  app.setGlobalPrefix("api/v1");
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = randomUUID(),
      start = Date.now();
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Request-Id", requestId);
    res.on("finish", () =>
      Logger.log(
        {
          requestId,
          method: req.method,
          status: res.statusCode,
          durationMs: Date.now() - start,
        },
        "HTTP",
      ),
    );
    next();
  });
  app.use(
    helmet(
      development
        ? {
            contentSecurityPolicy: {
              directives: { upgradeInsecureRequests: null },
            },
            strictTransportSecurity: false,
          }
        : {},
    ),
  );
  app.useBodyParser("json", { limit: "100kb" });
  app.useBodyParser("urlencoded", { limit: "100kb", extended: false });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new Errors());
  if (development)
    SwaggerModule.setup(
      "api/docs",
      app,
      SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
          .setTitle("Pharmora")
          .setVersion("1")
          .setDescription(
            "For mutations send X-Pharmora: 1 from the configured frontend origin. Cookies are issued by login and refresh.",
          )
          .addCookieAuth("pa", { type: "apiKey", in: "cookie" }, "pa")
          .build(),
      ),
    );
}
