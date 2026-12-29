const databases = {
  development: "pharmora_dev",
  test: "pharmora_test",
  staging: "pharmora_staging",
  production: "pharmora",
} as const;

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
  const appEnv = e.APP_ENV === undefined ? mode : required("APP_ENV");
  if (
    !Object.hasOwn(databases, appEnv) ||
    mode !== (appEnv === "staging" ? "production" : appEnv)
  )
    fail("APP_ENV");
  const db = databases[appEnv as keyof typeof databases];
  const configured = required("MONGODB_DB_NAME");
  // Existing local test runners switch NODE_ENV after loading the development file.
  const legacyTest =
    e.APP_ENV === undefined &&
    mode === "test" &&
    configured === databases.development;
  if (configured !== db && !legacyTest) fail("MONGODB_DB_NAME");
  if (required("MONGODB_TEST_DB_NAME") !== databases.test)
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
    !["", "/", "/" + db].includes(url.pathname) ||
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
  const keys = [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ];
  if (keys.some((k) => e[k]))
    for (const k of keys) {
      if (!/^[A-Za-z0-9_-]+$/.test(required(k))) fail(k);
    }
  const prefix = e.CLOUDINARY_FOLDER_PREFIX || "pharmora";
  if (typeof prefix !== "string" || !/^[a-zA-Z0-9_-]{1,60}$/.test(prefix))
    fail("CLOUDINARY_FOLDER_PREFIX");
  const reminder = Number(e.RECORD_REMINDER_DAYS ?? 30);
  if (!Number.isInteger(reminder) || reminder < 1 || reminder > 365)
    fail("RECORD_REMINDER_DAYS");
  function days(name: string, fallback: number) {
    const value = Number(e[name] ?? fallback);
    if (!Number.isInteger(value) || value < 1 || value > 1095) fail(name);
    return value;
  }
  return {
    ...e,
    ANALYTICS_DAYS: days("ANALYTICS_RETENTION_DAYS", 365),
    NOTICE_DAYS: days("NOTIFICATION_RETENTION_DAYS", 90),
    STALE_DAYS: days("INVENTORY_STALE_DAYS", 7),
    CLOUD_PREFIX: prefix,
    REMINDER_DAYS: reminder,
    NODE_ENV: mode,
    APP_ENV: appEnv,
    PORT: port("PORT"),
    REDIS_PORT: port("REDIS_PORT"),
    REDIS_HOST: required("REDIS_HOST"),
    MONGODB_URI: uri,
    MONGODB_DB_NAME: db,
    DB_NAME: db,
  };
}
