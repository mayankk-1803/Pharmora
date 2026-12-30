import type { SitePage } from "@pharmora/types";
export const pages: Record<SitePage, string> = {
  home: "Home",
  medicines: "Medicines",
  licence: "Drug licences",
  pharmacist: "Pharmacists",
  about: "About",
  contact: "Contact",
};
export const keys = ["home", "medicines", "about", "contact"] as SitePage[];
export function sitePath(slug: string, page: SitePage) {
  if (page === "licence" || page === "pharmacist")
    return "/" + slug + "/about#detail-" + page;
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
    page === "about" &&
    (input.group === "licence" || input.group === "pharmacist")
  )
    params.set("group", input.group);
  if (
    ["licence", "pharmacist", "medicines", "about"].includes(page) &&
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
