import { Inject, Injectable } from "@nestjs/common";
import type { send } from "@emailjs/nodejs";
import type { Settings } from "../config/security";
import { RedisService } from "../redis/redis";
import { digest } from "../common/utilities/tokens";
import { setTimeout as wait } from "node:timers/promises";

export const EMAILJS_SEND = Symbol("EMAILJS_SEND");
type Options = NonNullable<Settings["emailjs"]>;
export type Kind = keyof Options["templates"] | "account/invitation";

@Injectable()
export class EmailJsProvider {
  constructor(
    private redis: RedisService,
    @Inject(EMAILJS_SEND) private submit: typeof send,
  ) {}
  private async acquire(key: string) {
    // Every instance sharing this account must acquire a fresh slot per attempt.
    for (let i = 0; i < 4; i++) {
      if (await this.redis.reserveMailSlot(key)) return true;
      if (i < 3) await wait(1150);
    }
    return false;
  }
  async deliver(
    options: Options,
    kind: Kind,
    to: string,
    name: string,
    link: string,
    minutes: number,
  ) {
    if (kind === "account/invitation" && !options.staffInvitations)
      return false;
    const template =
      options.templates[kind === "account/invitation" ? "verify-email" : kind];
    const key = "pharmora:emailjs:" + digest(options.publicKey);
    const params = {
      to_email: to,
      to_name: name,
      expiry_minutes: minutes,
      ...(kind === "reset-password"
        ? { reset_url: link }
        : {
            verification_url: link,
            ...(options.staffInvitations
              ? {
                  action_label:
                    kind === "account/invitation"
                      ? "Review your pharmacy staff invitation"
                      : "Verify your Pharmora email",
                }
              : {}),
          }),
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!(await this.acquire(key))) return false;
      const timer = new AbortController();
      let status: number | undefined;
      try {
        const result = await Promise.race([
          this.submit(options.serviceId, template, params, {
            publicKey: options.publicKey,
            privateKey: options.privateKey,
          }),
          wait(5000, undefined, { signal: timer.signal }),
        ]);
        status = result?.status;
        if (status === 200) return true;
      } catch (error) {
        status = (error as { status?: number } | null)?.status;
      } finally {
        timer.abort();
      }
      // Never retry ambiguous transport timeouts or permanent credential errors.
      if (
        attempt ||
        !status ||
        !(status === 429 || (status >= 500 && status <= 599))
      )
        return false;
      await wait(1500);
    }
    return false;
  }
}
