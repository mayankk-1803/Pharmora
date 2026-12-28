import { getLocale, getTranslations } from "next-intl/server";
import { lookup } from "./lookup";
export async function getCopy() {
  const locale = await getLocale(),
    t = await getTranslations();
  return (source: string) =>
    locale === "hi" ? lookup(source, (key) => t.raw(key) as string) : source;
}
