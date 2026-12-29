import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
// Reject malformed identifiers before the root loading boundary streams a 200.
export function proxy(request: NextRequest) {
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
  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/:identifier/admin/:rest*",
    "/:identifier/super-admin/:rest*",
    "/super-admin/:rest*",
  ],
};
