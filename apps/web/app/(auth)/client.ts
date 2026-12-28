export type Profile = {
  id: string;
  pharmacies: { name: string; adminCode: string }[];
  fullName: string;
  email: string;
  platformRole: "USER" | "SUPER_ADMIN";
  onboardingStatus: "PENDING" | "COMPLETED";
};
export function destination(p: Profile) {
  return p.platformRole === "SUPER_ADMIN"
    ? "/super-admin"
    : p.onboardingStatus === "PENDING"
      ? "/onboarding"
      : p.pharmacies.length === 1 &&
          /^[1-9]\d{5}$/.test(p.pharmacies[0].adminCode)
        ? "/" + p.pharmacies[0].adminCode + "/admin"
        : "/account/security";
}
function request(
  path: string,
  method = "GET",
  body?: unknown,
  profile?: string,
) {
  return fetch(
    "/api/v1/" +
      (/^(onboarding|pharmacies)\//.test(path) ? path : "auth/" + path),
    {
      method,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-Pharmora": "1",
        ...(profile ? { "X-Profile": profile } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    },
  );
}
let pending: Promise<boolean> | undefined;
async function state(): Promise<{ access: boolean; refresh: boolean }> {
  const r = await request("session-state");
  if (!r.ok) throw Error("Unable to check session.");
  return r.json();
}
function refresh(rejected = false) {
  async function rotate() {
    const hints = await state();
    if (hints.access && (!rejected || (await request("me")).ok)) return true;
    if (!hints.refresh) return false;
    return (await request("refresh", "POST")).ok;
  }
  return (pending ??= (
    navigator.locks
      ? navigator.locks.request("pharmora-refresh", rotate)
      : rotate()
  )
    .then(async (result) => await result)
    .finally(() => {
      pending = undefined;
    }));
}
// Public pages may resume an existing session without redirecting visitors.
export async function landingDestination() {
  if (!(await refresh())) return null;
  let response = await request("me");
  if (response.status === 401 && (await refresh(true)))
    response = await request("me");
  return response.ok ? destination(await response.json()) : null;
}
export async function api(
  path: string,
  method = "GET",
  body?: unknown,
  privateRoute = true,
  profile?: string,
) {
  if (privateRoute && path === "me" && !(await refresh())) {
    location.replace("/login");
    throw Error("Session expired.");
  }
  let response = await request(path, method, body, profile);
  if (privateRoute && response.status === 401) {
    if (await refresh(true))
      response = await request(path, method, body, profile);
    if (response.status === 401) {
      location.replace("/login");
      throw Error("Session expired.");
    }
  }
  if (response.status === 409 && path.startsWith("onboarding/"))
    throw Error(
      "This draft or website address has changed. Reload to review the latest version.",
    );
  if (!response.ok)
    throw Error(
      response.status === 429
        ? "Too many attempts. Please wait a minute."
        : response.status === 401
          ? "Check your email, password and email verification."
          : response.status === 403
            ? "Access denied."
            : response.status >= 500
              ? "Service unavailable. Please try again."
              : "Check your details or request a new link.",
    );
  // A 202 only acknowledges a request. Verification must finish before success.
  if (
    path === "verify-email" &&
    (response.status !== 204 || response.redirected)
  )
    throw Error("Email verification could not be confirmed. Please try again.");
  return response.status === 204 || response.status === 202
    ? null
    : response.json();
}
