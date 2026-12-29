export function security(e: Record<string, unknown>) {
  const production = e.NODE_ENV === "production";
  function need(key: string) {
    const value = e[key];
    if (typeof value !== "string" || !value.trim())
      throw Error("Missing " + key);
    return value;
  }
  function number(k: string, min: number, max: number) {
    const n = Number(need(k));
    if (!Number.isInteger(n) || n < min || n > max) throw Error("Invalid " + k);
    return n;
  }
  function flag(k: string) {
    const v = need(k);
    if (!["true", "false"].includes(v)) throw Error("Invalid " + k);
    return v === "true";
  }
  const secret = need("JWT_ACCESS_SECRET"),
    origin = need("FRONTEND_URL"),
    secure = flag("COOKIE_SECURE");
  if (
    !/^[\w-]{43,}$/.test(secret) ||
    new Set(secret).size < 16 ||
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin
  )
    throw Error("Invalid secret or origin");
  if (production && (!secure || !origin.startsWith("https://")))
    throw Error("Unsafe production settings");
  const platformCode = need("SUPER_ADMIN_ROUTE_CODE");
  if (!/^[1-9]\d{5}$/.test(platformCode))
    throw Error("Invalid SUPER_ADMIN_ROUTE_CODE");
  const provider = need("MAIL_PROVIDER");
  if (provider !== "local" && provider !== "emailjs")
    throw Error("Invalid MAIL_PROVIDER");
  if (production && provider !== "emailjs")
    throw Error("Production requires EmailJS");
  if (e.NODE_ENV === "test" && provider !== "local")
    throw Error("Tests require local mail");
  function credential(key: string) {
    const value = need(key);
    if (!/^[A-Za-z0-9_-]{4,256}$/.test(value)) throw Error("Invalid " + key);
    return value;
  }
  const emailjs =
    provider === "emailjs"
      ? {
          serviceId: credential("EMAILJS_SERVICE_ID"),
          publicKey: credential("EMAILJS_PUBLIC_KEY"),
          privateKey: credential("EMAILJS_PRIVATE_KEY"),
          staffInvitations: e.EMAILJS_SHARED_INVITATIONS === "true",
          templates: {
            "verify-email": credential("EMAILJS_VERIFICATION_TEMPLATE_ID"),
            "reset-password": credential("EMAILJS_RESET_PASSWORD_TEMPLATE_ID"),
          },
        }
      : null;
  if (emailjs && new Set(Object.values(emailjs.templates)).size !== 2)
    throw Error("Use distinct EmailJS templates");
  return {
    platformCode,
    secret,
    origin,
    secure,
    issuer: need("JWT_ISSUER"),
    audience: need("JWT_AUDIENCE"),
    access: number("JWT_ACCESS_EXPIRATION", 1, 3600),
    refresh: number("REFRESH_TOKEN_EXPIRATION", 60, 2592000),
    verify: number("EMAIL_VERIFICATION_EXPIRATION", 60, 604800),
    reset: number("PASSWORD_RESET_EXPIRATION", 60, 3600),
    min: number("PASSWORD_MIN_LENGTH", 12, 64),
    emailjs,
  };
}
export type Settings = ReturnType<typeof security>;
