import { ROUTES } from "~/constants/strapi-endpoints";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type { Event, EventData, EventsPagination } from "~/models/event";
import { EVENT_DEFAULT_SORT } from "~/constants/index.ts";

/**
 * Fetches a paginated list of events from the Strapi CMS.
 *
 * @param {Object} [args] - Optional parameters for fetching events.
 * @param {number} [args.page=1] - The page number to fetch.
 * @param {number} [args.pageSize=25] - The number of events per page.
 * @param {string[]} [args.sortBy=['eventDate:desc', 'createdAt:desc']] - Sorting order for events.
 * @param {Record<string, any>} [args.filters] - Filters to apply when fetching events.
 * @returns {Promise<EventsPagination>} A promise resolving to an object containing the events and pagination metadata.
 */
async function listEvents<K extends keyof Event = keyof Event>(args?: {
  fields?: readonly K[];
  page?: number;
  pageSize?: number;
  sortBy?: string[];
  filters?: Record<string, any>;
}): Promise<{
  events: Pick<Event, K>[];
  pagination: EventsPagination["pagination"];
}> {
  const {
    page = 1,
    pageSize = 25,
    sortBy = EVENT_DEFAULT_SORT,
    filters,
  } = args ?? {};

  const queryParams = new URLSearchParams({
    "pagination[page]": String(page),
    "pagination[pageSize]": String(pageSize),
  });

  if (args?.fields) {
    args.fields.forEach((field, i) =>
      queryParams.append(`fields[${i}]`, field),
    );
  } else {
    queryParams.append("populate[0]", "eventImage");
  }

  sortBy.forEach((s, i) => queryParams.append(`sort[${i}]`, s));

  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      const keyPath = key.includes(".") ? key.replaceAll(".", "][") : key;

      // Handle $or / $and
      if ((key === "$or" || key === "$and") && Array.isArray(value)) {
        value.forEach((condition, index) => {
          Object.entries(condition).forEach(([field, ops]) => {
            const fieldPath = field.includes(".")
              ? field.replaceAll(".", "][")
              : field;

            Object.entries(ops as Record<string, any>).forEach(([op, val]) => {
              queryParams.append(
                `filters[${key}][${index}][${fieldPath}][${op}]`,
                String(val),
              );
            });
          });
        });
        return;
      }

      // Handle normal filters (including relation.slug)
      if (typeof value === "object" && value !== null) {
        Object.entries(value).forEach(([op, val]) => {
          queryParams.append(`filters[${keyPath}][${op}]`, String(val));
        });
      } else {
        queryParams.append(`filters[${keyPath}]`, String(value));
      }
    });
  }

  const data = await strapiFetch<EventData>({
    endpoint: ROUTES.EVENTS,
    queryParams,
  });

  return {
    events: data?.data ?? [],
    pagination: data?.meta?.pagination ?? {
      total: 0,
      page,
      pageSize,
      pageCount: 0,
    },
  };
}

export { listEvents };
