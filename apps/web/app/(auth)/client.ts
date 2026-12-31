import { transfer, metadata } from "./direct-upload";
import {
  acceptClock,
  announce,
  endSession,
  expired,
  session,
  type Clock,
} from "./session";
export class AccessDenied extends Error {}
import { withFeedback } from "../feedback";
import { accountChanged } from "@/pwa/drafts";
export type Profile = {
  platformDestination?: string;
  id: string;
  pharmacies: { name: string; adminCode: string }[];
  fullName: string;
  email: string;
  platformRole: "USER" | "SUPER_ADMIN";
  onboardingStatus: "PENDING" | "COMPLETED";
};
export function destination(p: Profile) {
  return p.platformRole === "SUPER_ADMIN"
    ? p.platformDestination &&
      /^\/[1-9]\d{5}\/super-admin$/.test(p.platformDestination)
      ? p.platformDestination
      : "/account/security"
    : p.onboardingStatus === "PENDING" && !p.pharmacies.length
      ? "/onboarding"
      : p.pharmacies.length === 1 &&
          /^[1-9]\d{5}$/.test(p.pharmacies[0].adminCode)
        ? "/" + p.pharmacies[0].adminCode + "/admin"
        : "/account/security";
}
export class VerificationRequired extends Error {
  override name = "VerificationRequired";
}
export class FieldError extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}
type Options = {
  platformCode?: string;
  replace?: string;
  repeatOf?: string;
  signal?: AbortSignal;
  binary?: boolean;
  onProgress?: (percent: number) => void;
};
function request(
  path: string,
  method = "GET",
  body?: unknown,
  profile?: string,
  options: Options = {},
) {
  const url =
    "/api/v1/" +
    (/^(admin|onboarding|pharmacies)\//.test(path) ? path : "auth/" + path);
  const init: RequestInit = {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.replace ? { "X-Replace": options.replace } : {}),
      "X-Pharmora": "1",
      ...(session.clock && path !== "login"
        ? { "X-Session-Scope": session.clock.scope }
        : {}),
      ...(options.platformCode
        ? { "X-Platform-Code": options.platformCode }
        : {}),
      ...(profile ? { "X-Profile": profile } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: options.signal
      ? AbortSignal.any([
          session.controller.signal,
          options.signal,
          AbortSignal.timeout(path.endsWith("/complete") ? 90000 : 45000),
        ])
      : AbortSignal.any([
          session.controller.signal,
          AbortSignal.timeout(25000),
        ]),
  };
  return fetch(url, init);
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
    if (hints.access) {
      if (!rejected) return true;
      const probe = await request("idle");
      if (probe.ok) return true;
      if (probe.status === 409) endSession("changed", false);
      if (probe.status !== 401) throw Error("Session check unavailable.");
    }
    if (!hints.refresh) return false;
    const result = await request("refresh", "POST");
    if (result.headers.get("X-Pharmora-Idle") && rejected && session.clock)
      endSession("idle");
    if (result.status === 409) endSession("changed", false);
    if (!result.ok && result.status !== 401)
      throw Error("Session check unavailable.");
    return result.ok;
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
export function api(
  path: string,
  method = "GET",
  body?: unknown,
  privateRoute = true,
  profile?: string,
  options: Options = {},
) {
  if (body instanceof FormData) {
    const file = body.get("file");
    if (
      !privateRoute ||
      method !== "POST" ||
      !/^pharmacies\/\d{6}\/(?:imports\/upload|theme\/images|[^/]+\/[^/]+\/media)\/[\w-]+$/.test(
        path,
      ) ||
      !(file instanceof File)
    )
      return Promise.reject(Error("Invalid upload request."));
    return upload(path, file, profile, options);
  }
  let accepted = false;
  return withFeedback(
    path,
    method,
    perform(path, method, body, privateRoute, profile, options, () => {
      accepted = true;
    }),
    options.signal,
    false,
    () => accepted,
  );
}
async function upload(
  path: string,
  file: File,
  profile: string | undefined,
  options: Options,
) {
  const signal = options.signal
    ? AbortSignal.any([session.controller.signal, options.signal])
    : session.controller.signal;
  const post = (step: string, data: unknown) =>
    perform(path + "/" + step, "POST", data, true, profile, {
      ...options,
      signal,
      binary: false,
    });
  options.onProgress?.(0);
  try {
    const ticket = await post("intent", {
      ...metadata(file),
      repeatOf: options.repeatOf,
    });
    const result = await transfer(ticket, file, signal, options.onProgress);
    return await post("complete", result);
  } catch (error) {
    if (signal.aborted) throw Error("Upload cancelled.");
    if (error instanceof TypeError || error instanceof DOMException)
      throw Error(
        "Connection interrupted. Check the latest status before retrying.",
      );
    throw error;
  }
}
async function perform(
  path: string,
  method = "GET",
  body?: unknown,
  privateRoute = true,
  profile?: string,
  options: Options = {},
  acknowledge?: () => void,
) {
  let response = await request(path, method, body, profile, options);
  if (privateRoute && response.status === 401) {
    if (await refresh(true))
      response = await request(path, method, body, profile, options);
    if (response.status === 401) {
      endSession(response.headers.get("X-Pharmora-Idle") ? "idle" : expired());
      throw Error("Session expired.");
    }
  }
  if (
    privateRoute &&
    response.status === 409 &&
    response.headers.get("X-Session-Changed")
  )
    endSession("changed", false);
  if (
    response.status === 403 &&
    /\/(intent|complete)$/.test(path) &&
    path.startsWith("pharmacies/")
  ) {
    if (!response.headers.get("content-type")?.includes("json"))
      throw Error("The firewall blocked the request. Contact support.");
    const reason = await response
      .clone()
      .json()
      .catch(() => null);
    if (reason?.detail) throw new FieldError(reason.field, reason.detail);
  }
  if (privateRoute && response.status === 403)
    throw new AccessDenied("Access denied.");
  if (response.status === 409 && path.startsWith("onboarding/"))
    throw Error(
      "This draft or website address has changed. Reload to review the latest version.",
    );
  if (
    !response.ok &&
    (path.startsWith("pharmacies/") || path.startsWith("admin/"))
  ) {
    const error = await response
      .clone()
      .json()
      .catch(() => null);
    if (error?.detail) throw new FieldError(error.field, error.detail);
    if (response.status === 413) throw Error("File exceeds the allowed size.");
    if (response.status === 404) throw Error("This record is unavailable.");
  }
  if (
    path === "login" &&
    response.status === 401 &&
    response.headers.get("X-Pharmora-Action") === "verify-email"
  )
    throw new VerificationRequired();
  if (response.ok && options.binary) return response.blob();
  if (!response.ok)
    throw Error(
      response.status === 429
        ? "Too many attempts. Please wait a minute."
        : response.status === 401
          ? "Check your email and password."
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
  if (
    ["logout", "logout-all", "change-password", "reset-password"].includes(path)
  ) {
    if (path !== "reset-password") {
      announce("logout");
      document.documentElement.dataset.signedOut = "";
      session.controller.abort();
    }
    await accountChanged();
  }
  if (path === "me" || path === "login") {
    const p: Profile & { idle?: Clock } = await response.json();
    if (path === "me" && p.idle) {
      acceptClock(p.idle);
      if (session.ending) throw Error("Session changed.");
    }
    await accountChanged(p.id);
    return p;
  }
  if (path === "idle" || path === "activity") {
    const clock: Clock = await response.json();
    acceptClock(clock);
    if (path === "activity") announce("updated");
    return clock;
  }
  if (
    method === "DELETE" &&
    path.startsWith("sessions/") &&
    response.headers.get("X-Session-Ended")
  )
    endSession("");
  if (response.status === 202) acknowledge?.();
  return response.status === 204 || response.status === 202
    ? null
    : response.json();
}
