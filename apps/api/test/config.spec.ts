import { validate } from "../src/config/validate";
const env = {
  NODE_ENV: "development",
  PORT: "3401",
  REDIS_PORT: "6382",
  REDIS_HOST: "localhost",
  FRONTEND_URL: "http://localhost:3400",
  MONGODB_URI: "mongodb+srv://fixture:fixture@cluster0.le5r0ng.mongodb.net/",
  MONGODB_DB_NAME: "pharmora_dev",
  MONGODB_TEST_DB_NAME: "pharmora_test",
};
test("development selection", () =>
  expect(validate(env).DB_NAME).toBe("pharmora_dev"));
test("test selection", () =>
  expect(validate({ ...env, NODE_ENV: "test" }).DB_NAME).toBe("pharmora_test"));
test("production selection", () =>
  expect(
    validate({ ...env, NODE_ENV: "production", MONGODB_DB_NAME: "pharmora" })
      .DB_NAME,
  ).toBe("pharmora"));
test.each([
  { MONGODB_URI: "" },
  { MONGODB_URI: env.MONGODB_URI + "?tls=false" },
  { MONGODB_DB_NAME: "pharmora" },
  { MONGODB_TEST_DB_NAME: "pharmora" },
  { PORT: "0" },
  { REDIS_PORT: "65536" },
])("reject unsafe settings %#", (patch) => {
  expect(() => validate({ ...env, ...patch })).toThrow();
});
