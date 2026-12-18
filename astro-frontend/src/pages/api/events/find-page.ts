import type { APIRoute } from "astro";
import { strapiFetch } from "~/helpers/strapi-fetch";
import { ROUTES } from "~/constants/strapi-endpoints";
import { ITEMS_PER_PAGE, EVENT_DEFAULT_SORT } from "~/constants/index.ts";
import type { EventData } from "~/models/event";

export const GET: APIRoute = async ({ url }) => {
  const rawId = url.searchParams.get("id");
  const associationSlug = url.searchParams.get("association") ?? undefined;
  const eventId = Number(rawId);

  if (!rawId) {
    return new Response(JSON.stringify({ error: "Missing required param: id" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return new Response(JSON.stringify({ error: "Invalid event id" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const buildParams = (extra: Record<string, string>) => {
    const params = new URLSearchParams(extra);
    EVENT_DEFAULT_SORT.forEach((sort, index) =>
      params.append(`sort[${index}]`, sort),
    );
    if (associationSlug) {
      params.append("filters[association][slug][$eq]", associationSlug);
    }
    return params;
  };

  const count = await strapiFetch<EventData>({
    endpoint: ROUTES.EVENTS,
    queryParams: buildParams({
      "fields[0]": "id",
      "pagination[page]": "1",
      "pagination[pageSize]": "1",
      "pagination[withCount]": "true",
    }),
  });
  const total = count?.meta?.pagination?.total ?? 0;
  if (!total) {
    return new Response(JSON.stringify({ error: "Event not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const ids: number[] = [];
  let slug = "";
  const pageSize = 100;
  for (let page = 1; page <= Math.ceil(total / pageSize); page++) {
    const data = await strapiFetch<EventData>({
      endpoint: ROUTES.EVENTS,
      queryParams: buildParams({
        "fields[0]": "id",
        "fields[1]": "slug",
        "pagination[page]": String(page),
        "pagination[pageSize]": String(pageSize),
      }),
    });
    for (const item of data?.data ?? []) {
      ids.push(item.id);
      if (item.id === eventId) slug = item.slug ?? "";
    }
    if (slug) break;
  }

  const index = ids.indexOf(eventId);
  if (index === -1) {
    return new Response(JSON.stringify({ error: "Event not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(
    JSON.stringify({
      page: Math.floor(index / ITEMS_PER_PAGE) + 1,
      slug,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
};
