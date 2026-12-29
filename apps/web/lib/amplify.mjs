// Shared deployment checks for Gen 3 and the classic Hosting v1 adapter.
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";

const env = process.env;
const gen3 = process.argv[2] === "--gen3";
const staging = env.PHARMORA_DEPLOY_MODE === "frontend-only-staging";
if (
  !staging &&
  env.PHARMORA_DEPLOY_MODE !== undefined &&
  env.PHARMORA_DEPLOY_MODE !== "production"
)
  throw Error("Invalid PHARMORA_DEPLOY_MODE");
const root = "apps/web";
const app = resolve(root);
const output = join(app, ".amplify-hosting");
const compute = join(output, "compute/default");
const assets = join(output, "static");
const next = join(app, ".next");
const json = (file) => JSON.parse(readFileSync(file, "utf8"));

if (
  (!gen3 && env.AMPLIFY_MONOREPO_APP_ROOT !== root) ||
  !existsSync(join(app, "next.config.ts"))
)
  throw Error(
    "Build from the repository root with AMPLIFY_MONOREPO_APP_ROOT=apps/web",
  );
if (
  process.platform !== "linux" ||
  process.versions.node.split(".")[0] !== "24"
)
  throw Error("Use Linux with Node.js 24 for the Amplify bundle");
for (const key of ["NEXT_PUBLIC_APP_URL", "API_INTERNAL_URL"]) {
  const value = env[key];
  if (staging && key === "API_INTERNAL_URL" && value === undefined) continue;
  if (
    !value?.startsWith("https://") ||
    !URL.canParse(value) ||
    new URL(value).origin !== value
  )
    throw Error("Expected a bare HTTPS origin for " + key);
}
if (env.NEXT_PUBLIC_APP_URL === env.API_INTERNAL_URL)
  throw Error("Backend origin must be distinct to prevent a proxy loop");
if (staging && env.API_INTERNAL_URL !== undefined)
  throw Error("Remove API_INTERNAL_URL for frontend-only staging");
if (!staging && !/^[a-f0-9]{64}$/.test(env.PLATFORM_ROUTE_DIGEST ?? ""))
  throw Error("Invalid PLATFORM_ROUTE_DIGEST");
if (
  env.NEXT_PUBLIC_API_BASE_URL !== "/api/v1" ||
  !env.NEXT_PUBLIC_APP_NAME?.trim()
)
  throw Error("Invalid public app settings");
if (
  readdirSync(app).some((f) =>
    /^\.env(?:\.(?:local|production|production\.local))?$/.test(f),
  )
)
  throw Error(
    "Build Amplify from a clean checkout without local environment files",
  );
if (gen3) {
  execFileSync("npx", ["--yes", "@aws-amplifygen3/adapter-nextjs@1.1.1"], {
    cwd: app,
    stdio: "inherit",
    env: {
      ...env,
      pnpm_config_verify_deps_before_run: "false",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  if (!existsSync(join(app, ".amplify", "deployment-manifest.json")))
    throw Error("Missing Amplify Gen 3 output");
  process.exit(0);
}
if (existsSync(output))
  throw Error("Use a clean output directory for Amplify packaging");

execFileSync(
  "pnpm",
  ["exec", "turbo", "run", "build", "--filter=@pharmora/web", "--force"],
  {
    stdio: "inherit",
    // The frozen hoisted install already ran. Don't let pnpm switch back to the local linker.
    env: {
      ...env,
      pnpm_config_verify_deps_before_run: "false",
      PHARMORA_STANDALONE: "true",
      NEXT_TELEMETRY_DISABLED: "1",
      TURBO_TELEMETRY_DISABLED: "1",
    },
  },
);

const standalone = join(next, "standalone");
const config = json(join(next, "required-server-files.json")).config;
if (
  !existsSync(join(standalone, root, "server.js")) ||
  config.output !== "standalone"
)
  throw Error("Missing monorepo standalone server");
mkdirSync(compute, { recursive: true });
cpSync(standalone, compute, { recursive: true, dereference: true });
cpSync(join(app, "public"), assets, { recursive: true });
cpSync(join(next, "static"), join(assets, "_next/static"), { recursive: true });

// The Hosting runtime is separate from the build shell. Never serialize the whole environment.
const runtime = {
  PORT: "3000",
  HOSTNAME: "0.0.0.0",
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  API_INTERNAL_URL: env.API_INTERNAL_URL,
  PLATFORM_ROUTE_DIGEST: staging ? undefined : env.PLATFORM_ROUTE_DIGEST,
  NEXT_PUBLIC_APP_URL: env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_APP_NAME: env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_API_BASE_URL: "/api/v1",
};
writeFileSync(
  join(compute, "server.js"),
  "Object.assign(process.env," +
    JSON.stringify(runtime) +
    ");\nrequire('./apps/web/server.js');\n",
);
const images = config.images;
const manifest = {
  version: 1,
  framework: {
    name: "next.js",
    version: json(join(app, "package.json")).dependencies.next,
  },
  computeResources: [
    { name: "default", runtime: "nodejs24.x", entrypoint: "server.js" },
  ],
  imageSettings: {
    sizes: [...new Set([...images.imageSizes, ...images.deviceSizes])],
    domains: [],
    remotePatterns: [],
    formats: images.formats,
    minimumCacheTTL: images.minimumCacheTTL,
    dangerouslyAllowSVG: false,
  },
  routes: [
    {
      path: "/_next/static/*",
      target: {
        kind: "Static",
        cacheControl: "public, max-age=31536000, immutable",
      },
    },
    { path: "/_next/image", target: { kind: "ImageOptimization" } },
    ...readdirSync(join(app, "public"), { withFileTypes: true }).map(
      (entry) => ({
        path: "/" + entry.name + (entry.isDirectory() ? "/*" : ""),
        target: {
          kind: "Static",
          cacheControl:
            entry.name === "sw.js"
              ? "no-cache, must-revalidate"
              : "public, max-age=300",
        },
      }),
    ),
    { path: "/*", target: { kind: "Compute", src: "default" } },
  ],
};
writeFileSync(
  join(output, "deploy-manifest.json"),
  JSON.stringify(manifest, null, 2),
);
let bytes = 0;
for (const file of readdirSync(compute, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!file.isFile()) continue;
  if (/^\.env(?:\.|$)/.test(file.name))
    throw Error("Unexpected environment file in compute output");
  bytes += statSync(join(file.parentPath, file.name)).size;
}
console.log("Amplify compute size in bytes", bytes);
if (bytes > 220000000)
  throw Error("Compute bundle exceeds the Amplify size budget");
