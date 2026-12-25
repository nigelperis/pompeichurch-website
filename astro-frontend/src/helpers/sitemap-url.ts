import { SITE_URL } from "~/constants/index";

export function sitemapUrl(path: string): string {
  const normalizedPath = path.replace(/^\/+|\/+$/g, "");
  return `${SITE_URL}/${normalizedPath}${normalizedPath ? "/" : ""}`;
}

export function sitemapEntry(path: string, updatedAt?: string): string {
  const loc = sitemapUrl(path)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  const timestamp = updatedAt ? Date.parse(updatedAt) : NaN;
  const lastmod = Number.isFinite(timestamp)
    ? `<lastmod>${new Date(timestamp).toISOString()}</lastmod>`
    : "";
  return `<url><loc>${loc}</loc>${lastmod}</url>`;
}
