import { keys, sitePath } from "./[identifier]/_site/routes";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const base = process.env.NEXT_PUBLIC_APP_URL!;
  const entries = ["/", "/privacy", "/terms"].map((path) => ({
    url: base + path,
  }));
  if (process.env.PHARMORA_FRONTEND_ONLY === "true") return entries;
  for (let page = 1; page <= 100000; page++) {
    try {
      const res = await fetch(
        process.env.API_INTERNAL_URL +
          "/api/v1/public/pharmacies/index/slugs?limit=50&page=" +
          page,
        { cache: "no-store", redirect: "error" },
      );
      if (!res.ok) break;
      const { slugs, more }: { slugs: string[]; more: boolean } =
        await res.json();
      for (const slug of slugs)
        for (const section of keys)
          entries.push({ url: base + sitePath(slug, section) });
      if (!more) break;
    } catch {
      break;
    }
  }
  return entries;
}
