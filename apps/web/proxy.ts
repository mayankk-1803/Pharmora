import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
// Reject malformed identifiers before the root loading boundary streams a 200.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const api = /^\/api\/v1(?:\/|$)/.test(path);
  if (process.env.PHARMORA_FRONTEND_ONLY === "true") {
    const options = {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      },
    };
    if (api)
      return NextResponse.json(
        { message: "Service temporarily unavailable" },
        options,
      );
    if (!/^\/(?:privacy\/?|terms\/?)?$/.test(path)) {
      const hi = request.cookies.get("pharmora-language")?.value === "hi";
      return new NextResponse(
        `<!doctype html><html lang="${hi ? "hi" : "en"}"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Pharmora</title><style>body{font:1.1rem/1.6 system-ui;margin:12vh auto;padding:1.5rem;max-width:36rem;color:#24172e;background:#f8f5fc}a{color:#713b85}@media(prefers-color-scheme:dark){body{color:#f8f5fc;background:#24172e}a{color:#d8b4fe}}</style>
        <main><strong>Pharmora</strong><h1>${hi ? "सेवा अस्थायी रूप से उपलब्ध नहीं है" : "Service temporarily unavailable"}</h1>
        <p>${hi ? "कृपया बाद में फिर से कोशिश करें।" : "Please try again later."}</p>
        <a href="/">${hi ? "होम पेज पर जाएँ" : "Return to homepage"}</a></main></html>`,
        {
          ...options,
          headers: {
            ...options.headers,
            "Content-Type": "text/html; charset=utf-8",
          },
        },
      );
    }
  }
  if (api) return NextResponse.next();
  const nonce = randomBytes(18).toString("base64");
  const policy = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self' 'nonce-" +
      nonce +
      "'" +
      (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "frame-src 'self' blob:",
    "worker-src 'self' blob:",
    "connect-src 'self' https://api.cloudinary.com" +
      (process.env.NODE_ENV === "development" ? " ws: wss:" : ""),
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  if (/^\/(?:account|onboarding)(?:\/|$)/.test(path))
    response.headers.set("Cache-Control", "private, no-store");
  if (
    !/^\/(?:[^/]+\/(?:admin|super-admin)|super-admin)(?:\/|$)/.test(
      request.nextUrl.pathname,
    )
  )
    return response;
  const identifier = request.nextUrl.pathname.split("/")[1];
  const platform = request.nextUrl.pathname.split("/")[2] === "super-admin";
  if (
    (platform &&
      createHash("sha256").update(identifier).digest("hex") !==
        process.env.PLATFORM_ROUTE_DIGEST) ||
    request.nextUrl.pathname === "/super-admin" ||
    !/^[1-9]\d{5}$/.test(identifier)
  )
    return new NextResponse("404 · Pharmacy not found", {
      status: 404,
      headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-store" },
    });

  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/api/v1/:rest*",
    "/((?!api/|_next/|.*\\.[^/]+$).*)",
    "/:identifier/admin/:rest*",
    "/:identifier/super-admin/:rest*",
    "/super-admin/:rest*",
  ],
};
