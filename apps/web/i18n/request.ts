import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import en from "./en.json";
import hi from "./hi.json";
export default getRequestConfig(async () => {
  const locale =
    (await cookies()).get("pharmora-language")?.value === "hi" ? "hi" : "en";
  return {
    locale,
    timeZone: "Asia/Kolkata",
    messages: locale === "hi" ? { ...en, ...hi } : en,
  };
});
