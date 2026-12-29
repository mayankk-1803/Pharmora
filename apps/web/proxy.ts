import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
// Reject malformed identifiers before the root loading boundary streams a 200.
export function proxy(request: NextRequest) {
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
    "connect-src 'self'" +
      (process.env.NODE_ENV === "development" ? " ws: wss:" : ""),
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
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
    "/((?!api/|_next/|.*\\.[^/]+$).*)",
    "/:identifier/admin/:rest*",
    "/:identifier/super-admin/:rest*",
    "/super-admin/:rest*",
  ],
};
