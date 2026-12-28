import type { APIRoute } from "astro";
import { pagesEvents } from "~/services/events/pages-events";

// The client-side search index only needs card fields.
export const GET: APIRoute = async () => {
  if (import.meta.env.PUBLIC_PAGES_EVENTS !== "true")
    return new Response(null, { status: 404 });
  return Response.json(
    (await pagesEvents()).map((event) => ({ ...event, markdown: undefined })),
  );
};
