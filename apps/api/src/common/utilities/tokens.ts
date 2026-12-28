import { randomBytes, createHash } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { BadRequestException } from "@nestjs/common";
export const random = () => randomBytes(32).toString("base64url");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function password(value: string, min: number, confirm: string) {
  if (value !== confirm || Array.from(value).length < min || value.length > 128)
    throw new BadRequestException();
  return hash(value, {
    algorithm: 2, // Argon2id in @node-rs/argon2
    memoryCost: 19456,
    timeCost: 3,
    parallelism: 1,
  });
}
