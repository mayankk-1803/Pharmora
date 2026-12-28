export function validate(e: Record<string, unknown>) {
  const fail = (key: string): never => {
    throw new Error("Invalid or missing " + key);
  };
  function required(key: string) {
    const v = e[key];
    return typeof v === "string" && v.trim() ? v : fail(key);
  }
  function port(key: string) {
    const n = Number(required(key));
    return Number.isInteger(n) && n > 0 && n <= 65535 ? n : fail(key);
  }
  const mode = required("NODE_ENV");
  if (!["development", "test", "production"].includes(mode)) fail("NODE_ENV");
  const db = required("MONGODB_DB_NAME");
  if (db !== (mode === "production" ? "pharmora" : "pharmora_dev"))
    fail("MONGODB_DB_NAME");
  if (required("MONGODB_TEST_DB_NAME") !== "pharmora_test")
    fail("MONGODB_TEST_DB_NAME");
  const uri = required("MONGODB_URI");
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return fail("MONGODB_URI");
  }
  if (
    url.protocol !== "mongodb+srv:" ||
    url.host !== "cluster0.le5r0ng.mongodb.net" ||
    !url.username ||
    !url.password ||
    !["", "/", "/" + (mode === "test" ? "pharmora_test" : db)].includes(
      url.pathname,
    ) ||
    url.hash
  )
    fail("MONGODB_URI");
  for (const [k, v] of url.searchParams)
    if (
      !["retryWrites", "w", "appName", "authSource", "tls", "ssl"].includes(
        k,
      ) ||
      (["tls", "ssl"].includes(k) && v !== "true") ||
      (k === "authSource" && v !== "admin")
    )
      fail("MONGODB_URI");
  if (!/^https?:\/\/[^/\s]+$/.test(required("FRONTEND_URL")))
    fail("FRONTEND_URL");
  return {
    ...e,
    NODE_ENV: mode,
    PORT: port("PORT"),
    REDIS_PORT: port("REDIS_PORT"),
    REDIS_HOST: required("REDIS_HOST"),
    MONGODB_URI: uri,
    DB_NAME: mode === "test" ? "pharmora_test" : db,
  };
}
