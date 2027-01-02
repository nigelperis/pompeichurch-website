import type { APIRoute } from "astro";
import { strapiFetch } from "~/helpers/strapi-fetch";
import { ROUTES } from "~/constants/strapi-endpoints";
import { ITEMS_PER_PAGE, EVENT_DEFAULT_SORT } from "~/constants/index.ts";
import type { EventData } from "~/models/event";

export const GET: APIRoute = async ({ url }) => {
  const isPreview =
    import.meta.env.PUBLIC_ENVIRONMENT !== "production" ||
    import.meta.env.MODE === "development";
  const withPreviewRobots = (response: Response) => {
    if (isPreview) response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  };
  const rawId = url.searchParams.get("id");
  const validId = rawId !== null && /^\d+$/.test(rawId);
  const associationSlug = url.searchParams.get("association") ?? undefined;
  const eventId = Number(rawId);

  if (!rawId) {
    return withPreviewRobots(
      Response.json({ error: "Missing required param: id" }, { status: 400 }),
    );
  }
  if (!validId || !Number.isSafeInteger(eventId) || eventId <= 0) {
    return withPreviewRobots(
      Response.json({ error: "Invalid event id" }, { status: 400 }),
    );
  }

  if (import.meta.env.PUBLIC_PAGES_EVENTS === "true") {
    const { pagesEvents } = await import("~/services/events/pages-events");
    const events = (await pagesEvents()).filter(
      (e) => !associationSlug || e.associationSlug === associationSlug,
    );
    const index = events.findIndex((e) => e.id === eventId);
    if (index < 0)
      return Response.json({ error: "Event not found" }, { status: 404 });
    return Response.json({
      page: Math.floor(index / ITEMS_PER_PAGE) + 1,
      slug: events[index].slug,
    });
  }

  // Strapi caps page size at 100. Follow its pagination and count only
  // preceding rows in the same order as the listing (including association filters).
  let offset = 0;
  let pageCount = 1;
  for (let page = 1; page <= pageCount; page++) {
    const params = new URLSearchParams({
      "fields[0]": "slug",
      "pagination[page]": String(page),
      "pagination[pageSize]": "100",
      "pagination[withCount]": "true",
    });
    EVENT_DEFAULT_SORT.forEach((sort, index) =>
      params.append(`sort[${index}]`, sort),
    );
    if (associationSlug) {
      params.append("filters[association][slug][$eq]", associationSlug);
    }
    const result = await strapiFetch<EventData>({
      endpoint: ROUTES.EVENTS,
      queryParams: params,
    });
    if (!result?.data.length) break;
    const index = result.data.findIndex((event) => event.id === eventId);
    if (index !== -1) {
      const response = Response.json({
        page: Math.floor((offset + index) / ITEMS_PER_PAGE) + 1,
        slug: result.data[index].slug,
      });
      return withPreviewRobots(response);
    }
    offset += result.data.length;
    pageCount = result.meta.pagination.pageCount;
  }

  const response = Response.json({ error: "Event not found" }, { status: 404 });
  return withPreviewRobots(response);
};
