import { Locale } from "~/enums/locale";
import { ITEMS_PER_PAGE } from "~/constants/index";
import { listEvents } from "~/services/events/list-events";

/**
 * Calls the `/api/events/find-page` endpoint to determine which paginated
 * events list page contains the given event, then returns the navigable URL.
 *
 * @param {number} eventId        - The numeric `id` of the event.
 * @param {Locale} locale         - The current locale, used to add the `/kok` prefix when needed.
 * @param {string} [associationSlug] - When provided, scopes the lookup to that association's
 *                                    event list and returns `/associations/[slug]/events?p=N`.
 * @returns {Promise<string>} A URL like `/events?p=2`, `/associations/slug/events?p=1`,
 *          or `/kok/events?p=2`. Falls back to the list root if the lookup fails.
 */
async function getEventListPageUrl(
  eventId: number,
  locale: Locale,
  associationSlug?: string,
): Promise<string> {
  const base = locale === Locale.KOK ? "/kok" : "";

  const fallback = associationSlug
    ? `${base}/associations/${associationSlug}/events/`
    : `${base}/events/`;

  try {
    const { events, pagination } = await listEvents({
      page: 1,
      pageSize: 500,
      filters: associationSlug
        ? { "association.slug": { $eq: associationSlug } }
        : undefined,
    });
    const eventIndex = events.findIndex((event) => event.id === eventId);
    if (eventIndex === -1 || pagination.total === 0) return fallback;
    const page = Math.floor(eventIndex / ITEMS_PER_PAGE) + 1;
    const slug = events[eventIndex]?.slug;
    return `${fallback}?p=${page}${slug ? `#${slug}` : ""}`;
  } catch {
    return fallback;
  }
}

export { getEventListPageUrl };
