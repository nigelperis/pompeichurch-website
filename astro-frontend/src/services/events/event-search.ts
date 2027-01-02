import type { Event } from "~/models/event";
import { createFuzzySearch } from "~/services/search/fuzzy-search";
import { listEvents } from "./list-events";

const fuzzyEventSearch = createFuzzySearch<Event>({
  keys: ["englishTitle", "konkaniTitle"],
  compareTies: (left, right) => {
    const dateOrder = right.eventDate.localeCompare(left.eventDate);
    if (dateOrder) return dateOrder;
    const createdOrder = right.createdAt.localeCompare(left.createdAt);
    return createdOrder || right.id - left.id;
  },
  // The CMS endpoint returns the full ordered catalogue in one response.
  pageSize:
    import.meta.env.PUBLIC_PAGES_EVENTS === "true"
      ? Number.MAX_SAFE_INTEGER
      : 100,
  preferLiteral: true,
  loadPage: async (page, pageSize, associationSlug) => {
    const result = await listEvents({
      page,
      pageSize,
      filters: associationSlug
        ? { "association.slug": { $eq: associationSlug } }
        : undefined,
    });
    return {
      items: result.events,
      pageCount: result.pagination.pageCount,
    };
  },
});

/**
 * Searches published event titles approximately, including minor typos.
 *
 * @param query Text to match against English and Konkani titles.
 * @param associationSlug Optional association slug used to limit the results.
 * @returns Up to 10 events, ordered by match relevance, with matched title ranges.
 */
export function searchEvents(query: string, associationSlug?: string) {
  return fuzzyEventSearch(query, associationSlug);
}
