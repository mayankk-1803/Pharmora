export function validateWeb(env: Record<string, string | undefined>) {
  for (const key of ["API_INTERNAL_URL", "NEXT_PUBLIC_APP_URL"]) {
    const value = env[key];
    if (
      !value ||
      !URL.canParse(value) ||
      new URL(value).origin !== value ||
      !/^https?:/.test(value)
    )
      throw new Error("Invalid " + key);
  }
  if (
    env.NEXT_PUBLIC_API_BASE_URL !== "/api/v1" ||
    !env.NEXT_PUBLIC_APP_NAME?.trim()
  )
    throw new Error("Invalid public app settings");
  return env.API_INTERNAL_URL!;
}
