import createNextIntlPlugin from "next-intl/plugin";
import path from "node:path";
import { validateWeb } from "../../packages/validation/index";
const api = validateWeb(process.env);
const config = {
  ...(process.env.PHARMORA_STANDALONE === "true" && {
    output: "standalone" as const,
    outputFileTracingRoot: path.resolve(__dirname, "../.."),
  }),
  // Freeze the mode in the artifact, including proxy and sitemap code.
  env: { PHARMORA_FRONTEND_ONLY: api ? "false" : "true" },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, must-revalidate" }],
      },
      {
        source:
          "/:path(login|register|forgot-password|reset-password|verify-email|onboarding|super-admin|account|api)/:rest*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value:
              "camera=(self), geolocation=(), microphone=(), payment=(), usb=()",
          },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  async rewrites() {
    if (!api) return [];
    return [{ source: "/api/v1/:path*", destination: api + "/api/v1/:path*" }];
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(config);
