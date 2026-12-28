import type { APIRoute } from "astro";
import { pagesObituaries } from "~/services/obituaries/pages-obituaries";

export const GET: APIRoute = async () => {
  if (import.meta.env.PUBLIC_PAGES_OBITUARIES !== "true")
    return new Response(null, { status: 404 });
  return Response.json(await pagesObituaries());
};
