import type { SitePage } from "@pharmora/types";
export const pages: Record<SitePage, string> = {
  home: "Home",
  medicines: "Medicines",
  licence: "Drug licences",
  pharmacist: "Pharmacists",
  about: "About",
  contact: "Contact",
};
export const keys = Object.keys(pages) as SitePage[];
export function sitePath(slug: string, page: SitePage) {
  return "/" + slug + (page === "home" ? "" : "/" + page);
}
export const endpoint = (page: SitePage) =>
  page === "home"
    ? ""
    : "/" + page + (page === "licence" || page === "pharmacist" ? "s" : "");
export type Search = Record<string, string | undefined>;
export function query(page: SitePage, input: Search) {
  const params = new URLSearchParams();
  if (
    ["licence", "pharmacist", "medicines"].includes(page) &&
    input.page &&
    /^[1-9]\d{0,4}$/.test(input.page)
  )
    params.set("page", input.page);
  if (page === "medicines") {
    for (const key of ["q", "form", "category", "sort"]) {
      const v = input[key];
      if (v) params.set(key, v.slice(0, key === "category" ? 120 : 80));
    }
  }
  return params.toString();
}
