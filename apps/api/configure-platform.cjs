// Run from apps/api with node --env-file=.env configure-platform.cjs
const fs = require("node:fs");
const { randomInt, createHash } = require("node:crypto");
const { MongoClient } = require("mongoose").mongo;
async function configure() {
  const { NODE_ENV, MONGODB_URI, MONGODB_DB_NAME, SUPER_ADMIN_ROUTE_CODE } =
    process.env;
  if (
    NODE_ENV !== "development" ||
    MONGODB_DB_NAME !== "pharmora_dev" ||
    new URL(MONGODB_URI).hostname !== "cluster0.le5r0ng.mongodb.net" ||
    !MONGODB_URI.startsWith("mongodb+srv:")
  )
    throw Error();
  const client = new MongoClient(MONGODB_URI, {
    tls: true,
    serverSelectionTimeoutMS: 10000,
  });
  try {
    const pharmacies = client.db(MONGODB_DB_NAME).collection("pharmacies");
    let code = SUPER_ADMIN_ROUTE_CODE;
    if (code && !/^[1-9]\d{5}$/.test(code)) throw Error();
    do {
      code = code || String(randomInt(100000, 1000000));
      if (
        !(await pharmacies.findOne(
          { adminCode: code },
          { projection: { _id: 1 } },
        ))
      )
        break;
      if (SUPER_ADMIN_ROUTE_CODE) throw Error();
      code = "";
    } while (true);
    function save(path, key, value) {
      const file = fs.readFileSync(path, "utf8");
      const existing = file.match(new RegExp("^" + key + "=(.*)$", "m"));
      if (existing?.[1] && existing[1].trim() !== value) throw Error();
      if (!existing) fs.appendFileSync(path, "\n" + key + "=" + value + "\n");
      else if (!existing[1])
        fs.writeFileSync(path, file.replace(existing[0], key + "=" + value));
    }
    save(".env", "SUPER_ADMIN_ROUTE_CODE", code);
    save(
      "../web/.env.local",
      "PLATFORM_ROUTE_DIGEST",
      createHash("sha256").update(code).digest("hex"),
    );
    console.log("Local platform route /" + code + "/super-admin");
  } finally {
    await client.close();
  }
}
configure().catch(() => {
  console.error(
    "Cannot reserve local platform route. Check configuration and Atlas connectivity.",
  );
  process.exitCode = 1;
});
