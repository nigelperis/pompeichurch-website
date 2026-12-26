import type { APIRoute } from "astro";
import { navLinks } from "../constants/nav-links";
import { listAssociations } from "../services/associations/list-associations";
import { Locale } from "../enums/locale";
import { listParishionersAchievements } from "~/services/parishioners-achievements/list-achievements";
import { sitemapEntry } from "~/helpers/sitemap-url";

export const GET: APIRoute = async () => {
  const entry: string[] = [];

  for (const item of navLinks) {
    const links = item.type === "expandable" ? item.expandedLinks : [item];
    for (const { href } of links) {
      entry.push(sitemapEntry(href), sitemapEntry(`/${Locale.KOK}${href}`));
    }
  }

  const [english, konkani] = await Promise.all([
    listAssociations({ locale: Locale.EN }),
    listAssociations({ locale: Locale.KOK }),
  ]);

  // Match the Konkani page's fallback to English for missing translations.
  const localized = new Map(english.map((a) => [a.slug, a]));
  for (const association of konkani) {
    localized.set(association.slug, association);
  }
  for (const { slug, updatedAt } of english) {
    entry.push(sitemapEntry(`/associations/${slug}`, updatedAt));
  }
  for (const { slug, updatedAt } of localized.values()) {
    entry.push(sitemapEntry(`/${Locale.KOK}/associations/${slug}`, updatedAt));
  }

  let page = 1;
  let pageCount: number;
  do {
    const { parishionersAchievements, pagination } =
      await listParishionersAchievements({ page, pageSize: 100 });
    for (const { slug, updatedAt } of parishionersAchievements) {
      if (!slug) continue;
      const path = `/parishioners-achievements/${slug}`;
      entry.push(
        sitemapEntry(path, updatedAt),
        sitemapEntry(`/${Locale.KOK}${path}`, updatedAt),
      );
    }
    pageCount = pagination.pageCount;
    page++;
  } while (page <= pageCount);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
            ${entry.join("\n")}
    </urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "max-age=3600, public, stale-while-revalidate=1800",
    },
  });
};
