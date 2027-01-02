import { Impression, MediaRefresh } from "./impression";
import { getLocale } from "next-intl/server";
import { getCopy } from "@/i18n/server";
import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import type { SitePage, PharmacySite } from "@pharmora/types";
import { pages, sitePath, endpoint, query, type Search } from "./routes";
import { Renderer } from "./renderer";
export type Params = {
  params: Promise<{ identifier: string; page?: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const load = cache(
  async (
    slug: string,
    page: SitePage,
    params: string,
    qr: boolean,
  ): Promise<PharmacySite> => {
    if (!process.env.API_INTERNAL_URL) throw Error("Pharmacy unavailable");
    const response = await fetch(
      process.env.API_INTERNAL_URL +
        "/api/v1/public/pharmacies/" +
        slug +
        endpoint(page) +
        (qr ? "?source=qr" : params ? "?" + params : ""),
      {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      },
    );
    if ([400, 404].includes(response.status)) notFound();
    if (!response.ok) throw Error("Pharmacy unavailable");
    const data: PharmacySite = await response.json();
    if (
      data.status !== "PUBLISHED" ||
      !data.publication ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug)
    )
      notFound();
    if (data.slug !== slug)
      redirect(
        sitePath(data.slug, page) +
          (qr ? "?source=qr" : params ? "?" + params : ""),
      );
    return data;
  },
);
async function resolve(props: Params) {
  const { identifier: slug, page: rawSegment } = await props.params;
  const segment =
    rawSegment === "licences"
      ? "licence"
      : rawSegment === "pharmacists"
        ? "pharmacist"
        : rawSegment;
  if (
    slug.length > 80 ||
    !/^([a-z0-9]+-)*[a-z0-9]+$/.test(slug) ||
    !/[a-z]/.test(slug) ||
    (segment !== undefined &&
      (segment === "home" || !Object.hasOwn(pages, segment)))
  )
    notFound();
  const page = (segment ?? "home") as SitePage;
  const raw = await props.searchParams;
  const search: Search = {};
  for (const key of ["page", "q", "sort", "category", "form", "group"])
    if (typeof raw[key] === "string") search[key] = raw[key];
  if (page === "licence" || page === "pharmacist") {
    const qs = query("about", { group: page, page: search.page });
    redirect(sitePath(slug, "about") + "?" + qs + "#detail-" + page);
  }
  const params = query(page, search);
  const qr = page === "home" && raw.source === "qr";
  const original = await load(slug, page, params, qr);
  const site =
    (await getLocale()) === "hi" && original.descriptionHi
      ? { ...original, description: original.descriptionHi }
      : original;
  const url = new URL(sitePath(slug, page), process.env.NEXT_PUBLIC_APP_URL)
    .href;
  return {
    site,
    url,
    page,
    search: Object.fromEntries(new URLSearchParams(params)),
    filtered: !!params,
  };
}
export async function metadataFor(props: Params): Promise<Metadata> {
  const { site, page, url, filtered } = await resolve(props);
  const ui = await getCopy();
  const title =
    site.name +
    " · " +
    (page === "home"
      ? site.type === "HOSPITAL"
        ? ui("Hospital pharmacy")
        : ui("Retail pharmacy")
      : ui(pages[page]));
  const description = (
    site.description || [title, site.address].filter(Boolean).join(" · ")
  ).slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: site.name,
    },
    robots: { index: !filtered, follow: true },
  };
}
export async function PublicPage(props: Params) {
  const { site, url, page, search } = await resolve(props);
  const schema = {
    "@context": "https://schema.org",
    "@type": "Pharmacy",
    url,
    name: site.name,
    address: site.address,
    telephone: site.phone,
    email: site.email,
    description: site.description,
  };
  return (
    <>
      {page === "home" && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <MediaRefresh slug={site.slug} />
      {site.viewTicket && (
        <Impression
          audienceTicket={site.audienceTicket}
          slug={site.slug}
          key={site.viewTicket}
          ticket={site.viewTicket}
        />
      )}
      <Renderer {...{ site, page, search }} draft={site.publication} />
    </>
  );
}
