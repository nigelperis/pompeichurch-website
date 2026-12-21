import type { APIRoute } from "astro";
import type { Obituary } from "~/models/obituary";
import { Locale } from "~/enums/locale";
import { sitemapEntry } from "~/helpers/sitemap-url";
import { listObituaries } from "~/services/obituaries/list-obituaries";

export const GET: APIRoute = async () => {
  const entry: string[] = [];
  const allObituaries: Obituary[] = [];

  let currentPage = 1;
  let totalPages: number;

  do {
    const obituaries = await listObituaries({
      page: currentPage,
      pageSize: 100,
    });
    allObituaries.push(...obituaries.obituaries);
    currentPage++;
    totalPages = obituaries.pagination.pageCount;
  } while (currentPage <= totalPages);

  for (const { slug, updatedAt } of allObituaries) {
    const path = `/obituary/${slug}`;
    entry.push(
      sitemapEntry(path, updatedAt),
      sitemapEntry(`/${Locale.KOK}${path}`, updatedAt),
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
            ${entry.join("\n")}
    </urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "text/xml",
    },
  });
};
