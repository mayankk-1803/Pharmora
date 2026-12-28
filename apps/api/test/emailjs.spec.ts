import "reflect-metadata";
import { ConfigService } from "@nestjs/config";
import { Logger } from "@nestjs/common";
import { RedisService } from "../src/redis/redis";
import { EmailJsProvider } from "../src/mail/emailjs";
import { Mail } from "../src/mail/mail";
import { random } from "../src/common/utilities/tokens";

const address = "owner@example.invalid";
const recipient = { email: address, fullName: "Example Owner" };
const settings = {
  verify: 86400,
  reset: 900,
  origin: "https://pharmora.invalid",
  emailjs: {
    serviceId: "service_fixture",
    publicKey: "public_fixture",
    privateKey: "private_fixture",
    templates: {
      "verify-email": "verification",
      "reset-password": "reset",
    },
  },
};
function fixture() {
  const redis = new RedisServiceMock();
  const sdk = jest.fn().mockResolvedValue({ status: 200 });
  const provider = new EmailJsProvider(redis as unknown as RedisService, sdk);
  const mail = new Mail(
    new ConfigService({ NODE_ENV: "development", security: settings }),
    provider,
  );
  const log = jest.spyOn(Logger, "error").mockImplementation(() => {});
  return { mail, redis, sdk, log };
}
class RedisServiceMock {
  reserveMailSlot = jest.fn().mockResolvedValue(true);
}
afterEach(() => {
  jest.restoreAllMocks();
});
test.each(["verify-email", "reset-password"] as const)(
  "fixed template and parameters for %s",
  async (kind) => {
    const { mail, sdk } = fixture();
    const token = random();
    expect(await mail.send(recipient, kind, token)).toBe(true);
    const expected: Record<string, string | number> = {
      to_email: address,
      to_name: recipient.fullName,
      expiry_minutes: kind === "verify-email" ? 1440 : 15,
    };

    expected[kind === "verify-email" ? "verification_url" : "reset_url"] =
      settings.origin + "/" + kind + "#" + token;
    const [service, template, params, keys] = sdk.mock.calls[0];
    expect(service).toBe(settings.emailjs.serviceId);
    expect(template).toBe(settings.emailjs.templates[kind]);
    expect(JSON.stringify(params) === JSON.stringify(expected)).toBe(true);
    expect(
      keys.privateKey === settings.emailjs.privateKey &&
        keys.publicKey === settings.emailjs.publicKey,
    ).toBe(true);
  },
);
test.each([400, 401, 403])(
  "denial %s stays private and never falls back",
  async (status) => {
    const { mail, sdk, log } = fixture();
    sdk.mockRejectedValue({ status, text: "provider detail" });
    expect(await mail.send(recipient, "verify-email", random())).toBe(false);
    expect(sdk).toHaveBeenCalledTimes(1);
    expect(mail.inbox.size).toBe(0);
    expect(log).toHaveBeenCalledWith("Mail acceptance not confirmed", "Mail");
  },
);
test("ambiguous transport failure is not retried", async () => {
  const { mail, sdk } = fixture();
  sdk.mockRejectedValue(new Error("network"));
  expect(await mail.send(recipient, "verify-email", random())).toBe(false);
  expect(sdk).toHaveBeenCalledTimes(1);
});
test("non-acceptance cannot report success", async () => {
  const { mail, sdk } = fixture();
  sdk.mockResolvedValue({ status: 0 });
  expect(await mail.send(recipient, "verify-email", random())).toBe(false);
});
test.each([429, 503])(
  "temporary %s retries with another Redis slot",
  async (status) => {
    const { mail, sdk, redis } = fixture();
    sdk.mockRejectedValueOnce({ status });
    expect(await mail.send(recipient, "verify-email", random())).toBe(true);
    expect(redis.reserveMailSlot).toHaveBeenCalledTimes(2);
    expect(sdk).toHaveBeenCalledTimes(2);
  },
);
test("provider waits for a free slot", async () => {
  const { mail, sdk, redis } = fixture();
  redis.reserveMailSlot.mockResolvedValueOnce(false);
  expect(await mail.send(recipient, "verify-email", random())).toBe(true);
  expect(redis.reserveMailSlot).toHaveBeenCalledTimes(2);
  expect(sdk).toHaveBeenCalledTimes(1);
});
test("Redis outage prevents unmetered requests", async () => {
  const { mail, sdk, redis } = fixture();
  redis.reserveMailSlot.mockRejectedValue(new Error());
  expect(await mail.send(recipient, "verify-email", random())).toBe(false);
  expect(sdk).not.toHaveBeenCalled();
});
test("reject recipient lists and missing link values", async () => {
  const { mail, sdk } = fixture();
  expect(
    await mail.send(
      { ...recipient, email: address + "," + address },
      "verify-email",
      random(),
    ),
  ).toBe(false);
  expect(await mail.send(recipient, "reset-password", "")).toBe(false);
  expect(sdk).not.toHaveBeenCalled();
});
