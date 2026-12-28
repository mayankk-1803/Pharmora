import { security } from "../src/config/security";
import { randomBytes } from "node:crypto";
const env = {
  NODE_ENV: "development",
  JWT_ACCESS_SECRET: randomBytes(48).toString("base64url"),
  JWT_ISSUER: "test",
  JWT_AUDIENCE: "web",
  JWT_ACCESS_EXPIRATION: "900",
  REFRESH_TOKEN_EXPIRATION: "604800",
  PASSWORD_RESET_EXPIRATION: "900",
  EMAIL_VERIFICATION_EXPIRATION: "86400",
  PASSWORD_MIN_LENGTH: "12",
  FRONTEND_URL: "http://localhost:3400",
  COOKIE_SECURE: "false",
  MAIL_PROVIDER: "local",
};
test("local mail capture", () => expect(security(env).emailjs).toBeNull());
test.each([
  { JWT_ACCESS_SECRET: "" },
  { JWT_ACCESS_EXPIRATION: "0" },
  { PASSWORD_MIN_LENGTH: "1" },
  { COOKIE_SECURE: "maybe" },
  { NODE_ENV: "production" },
  { MAIL_PROVIDER: "emailjs" },
])("reject insecure configuration %#", (patch) =>
  expect(() => security({ ...env, ...patch })).toThrow(),
);
const keys = {
  EMAILJS_PUBLIC_KEY: "public_fixture",
  EMAILJS_PRIVATE_KEY: "private_fixture",
  EMAILJS_SERVICE_ID: "service_fixture",
  EMAILJS_VERIFICATION_TEMPLATE_ID: "verify_fixture",
  EMAILJS_RESET_PASSWORD_TEMPLATE_ID: "reset_fixture",
};
const configured = { ...env, ...keys, MAIL_PROVIDER: "emailjs" };
test("test mail cannot send externally", () =>
  expect(() => security({ ...configured, NODE_ENV: "test" })).toThrow());
test("only two templates are required", () =>
  expect(security(configured).emailjs?.templates).toEqual({
    "verify-email": keys.EMAILJS_VERIFICATION_TEMPLATE_ID,
    "reset-password": keys.EMAILJS_RESET_PASSWORD_TEMPLATE_ID,
  }));
test.each(Object.keys(keys))("require %s", (key) =>
  expect(() => security({ ...configured, [key]: "" })).toThrow(),
);
test.each([
  { MAIL_PROVIDER: "" },
  { MAIL_PROVIDER: "smtp" },
  { EMAILJS_PRIVATE_KEY: "invalid key" },
  { EMAILJS_PUBLIC_KEY: " " },
  { EMAILJS_RESET_PASSWORD_TEMPLATE_ID: keys.EMAILJS_VERIFICATION_TEMPLATE_ID },
])("invalid provider config %#", (patch) =>
  expect(() => security({ ...configured, ...patch })).toThrow(),
);
test("production rejects local even under HTTPS", () =>
  expect(() =>
    security({
      ...env,
      NODE_ENV: "production",
      FRONTEND_URL: "https://example.invalid",
      COOKIE_SECURE: "true",
    }),
  ).toThrow());
