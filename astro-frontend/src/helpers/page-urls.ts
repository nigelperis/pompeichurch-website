import { Locale } from "~/enums/locale";

export function pageNumber(url: URL): number | null {
  const values = url.searchParams.getAll("p");
  if (!values.length) return 1;
  if (values.length !== 1 || !/^[1-9]\d*$/.test(values[0])) return null;
  const value = Number(values[0]);
  return Number.isSafeInteger(value) ? value : null;
}

export function localizedPath(pathname: string, locale: Locale): string {
  const path = pathname.replace(/^\/kok(?:\/|$)/, "/").replace(/^\/+/, "/");
  return locale === Locale.KOK ? `/kok${path}` : path;
}

export function pageUrls(
  site: URL,
  request: URL,
  pagination?: {
    currentPage: number;
    totalPages: number;
    year?: string | null;
    ward?: string | null;
  },
) {
  const url = new URL(site);
  url.pathname = request.pathname;
  if (pagination) {
    const { currentPage, totalPages, year, ward } = pagination;
    if (year && /^\d{4}$/.test(year)) url.searchParams.set("year", year);
    if (ward) url.searchParams.set("ward", ward);
    if (currentPage > 1 && currentPage <= totalPages) {
      url.searchParams.set("p", String(currentPage));
    }
  }
  const canonical = url.href;
  url.pathname = localizedPath(request.pathname, Locale.EN);
  const en = url.href;
  url.pathname = localizedPath(request.pathname, Locale.KOK);
  return { canonical, en, kok: url.href };
}
