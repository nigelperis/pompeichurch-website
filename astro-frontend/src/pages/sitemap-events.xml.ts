import type { APIRoute } from "astro";
import type { Event } from "~/models/event";
import { Locale } from "~/enums/locale";
import { sitemapEntry } from "~/helpers/sitemap-url";
import { listEvents } from "~/services/events/list-events";

export const GET: APIRoute = async () => {
  const entry: string[] = [];
  const allEvents: Pick<Event, "slug" | "updatedAt">[] = [];

  let currentPage = 1;
  let totalPages: number;

  do {
    const events = await listEvents({
      page: currentPage,
      pageSize: 100,
      fields: ["slug", "updatedAt"],
    });
    allEvents.push(...events.events);
    currentPage++;
    totalPages = events.pagination.pageCount;
  } while (currentPage <= totalPages);

  for (const { slug, updatedAt } of allEvents) {
    const path = `/events/${slug}`;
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
