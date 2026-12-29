export function validateWeb(env: Record<string, string | undefined>) {
  const staging = env.PHARMORA_DEPLOY_MODE === "frontend-only-staging";
  if (staging && env.API_INTERNAL_URL !== undefined)
    throw new Error(
      "Frontend-only staging requires API_INTERNAL_URL to be unset",
    );
  for (const key of ["API_INTERNAL_URL", "NEXT_PUBLIC_APP_URL"]) {
    if (staging && key === "API_INTERNAL_URL") continue;
    const value = env[key];
    if (
      !value ||
      !URL.canParse(value) ||
      new URL(value).origin !== value ||
      !/^https?:/.test(value) ||
      (staging && !value.startsWith("https://"))
    )
      throw new Error("Invalid " + key);
  }
  if (
    env.NEXT_PUBLIC_API_BASE_URL !== "/api/v1" ||
    !env.NEXT_PUBLIC_APP_NAME?.trim()
  )
    throw new Error("Invalid public app settings");
  return env.API_INTERNAL_URL;
}
