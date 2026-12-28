import { validateWeb } from "../../packages/validation/index";
const api = validateWeb(process.env);
const config = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: api + "/api/v1/:path*" }];
  },
};

export default config;
