import { Injectable, Module, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { isEmail } from "class-validator";
import { EmailJsProvider, EMAILJS_SEND, type Kind } from "./emailjs";
import { RedisModule } from "../redis/redis";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import type { Settings } from "../config/security";
@Injectable()
export class Mail {
  constructor(
    private config: ConfigService,
    private provider: EmailJsProvider,
  ) {}
  readonly inbox = new Map<string, string>();
  async send(
    recipient: { email: string; fullName: string },
    kind: Kind,
    token: string,
  ) {
    try {
      const { email: to, fullName } = recipient;
      if (!isEmail(to) || /[\r\n,;]/.test(to)) throw Error();
      if (!/^[\w-]{43}$/.test(token)) throw Error();
      const c = this.config.getOrThrow<Settings>("security");
      const title = {
        "account/invitation": "Accept your pharmacy invitation",
        "verify-email": "Verify your email",
        "reset-password": "Reset your password",
      }[kind];
      const link = c.origin + "/" + kind + "#" + token;
      const minutes =
        kind === "account/invitation"
          ? 1440
          : (kind === "verify-email" ? c.verify : c.reset) / 60;
      if (c.emailjs) {
        if (
          !(await this.provider.deliver(
            c.emailjs,
            kind,
            to,
            fullName,
            link,
            minutes,
          ))
        )
          throw Error();
        return true;
      }
      if (this.config.get("NODE_ENV") === "production") throw Error();
      const note =
        "This single-use link expires in " +
        minutes +
        " minutes. If you did not request this, ignore this message.";
      const message = {
        from: "Pharmora",
        to,
        subject: "Pharmora | " + title,
        text: ["Pharmora", title, note, link].join("\n"),
        html:
          '<main style="font:16px/1.6 Arial;color:#24172E;background:#F8F5FC;padding:24px"><strong style="color:#713B85">✚ Pharmora</strong><h1>' +
          title +
          "</h1><p>" +
          note +
          "</p>" +
          '<a style="display:inline-block;background:#713B85;color:#FFFFFF;padding:12px 20px;border-radius:12px;text-decoration:none" href="' +
          link +
          '">' +
          title +
          "</a>" +
          "</main>",
      };
      if (this.config.get("NODE_ENV") === "test") {
        this.inbox.set(to, message.text);
        return true;
      }
      await mkdir(".mail", { recursive: true, mode: 0o700 });
      await writeFile(
        ".mail/" + randomUUID() + ".json",
        JSON.stringify(message),
        {
          mode: 0o600,
          flag: "wx",
        },
      );
      return true;
    } catch {
      Logger.error("Mail acceptance not confirmed", "Mail");
      return false;
    }
  }
}
@Module({
  imports: [RedisModule],
  providers: [
    Mail,
    EmailJsProvider,
    {
      provide: EMAILJS_SEND,
      useFactory: async () => (await import("@emailjs/nodejs")).send,
    },
  ],
  exports: [Mail],
})
export class MailModule {}
