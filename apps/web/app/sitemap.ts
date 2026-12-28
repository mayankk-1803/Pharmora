export default function sitemap() {
  return ["/", "/privacy", "/terms"].map((path) => ({
    url: process.env.NEXT_PUBLIC_APP_URL + path,
  }));
}
