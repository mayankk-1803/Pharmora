import { ConfigService } from "@nestjs/config";
import { randomInt } from "node:crypto";
import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Store } from "../auth/store";
import type { IdentityInput, Proposal } from "./dto";
const reserved = new Set(
  "privacy terms login register onboarding account super-admin admin api forgot-password reset-password verify-email resend-verification security health docs favicon robots sitemap next logout change-password".split(
    " ",
  ),
);
export function valid(slug: string) {
  return (
    slug.length <= 80 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) &&
    /[a-z]/.test(slug) &&
    !reserved.has(slug)
  );
}
export function normalize(s: string) {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-|-$/g, "");
}
@Injectable()
export class Identifiers {
  constructor(
    private db: Store,
    private config: ConfigService,
  ) {}
  code() {
    const reservedCode = this.config.getOrThrow<string>(
      "SUPER_ADMIN_ROUTE_CODE",
    );
    let candidate: string;
    do {
      candidate = String(randomInt(100000, 1000000));
    } while (candidate === reservedCode);
    return candidate;
  }
  async propose({
    name,
    city,
    locality,
    slug,
  }: IdentityInput): Promise<Proposal> {
    if (slug) {
      if (!valid(slug)) throw new BadRequestException();
      return {
        slug,
        available:
          !(await this.db.pharmacies.exists({ slug })) &&
          !(await this.db.aliases.exists({ slug })),
      };
    }
    const stem = normalize(name);
    const base = valid(stem)
      ? stem
      : stem && /[a-z]/.test(stem)
        ? stem + "-pharmacy"
        : "pharmacy";
    const options = new Set([
      base,
      ...[city, locality].map((s) => base + "-" + normalize(s).slice(0, 19)),
      ...Array.from({ length: 10 }, (_, i) => base + "-" + (i + 2)),
      base + "-" + randomInt(10000, 100000),
    ]);
    const taken = await this.db.pharmacies.distinct("slug", {
      slug: { $in: [...options] },
    });
    taken.push(
      ...(await this.db.aliases.distinct("slug", {
        slug: { $in: [...options] },
      })),
    );
    for (const candidate of options)
      if (valid(candidate) && !taken.includes(candidate))
        return { slug: candidate, available: true };
    throw new ServiceUnavailableException();
  }
}
