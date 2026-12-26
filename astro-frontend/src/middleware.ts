import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();

  // Only shared, successful pages. Never cache a missing slug before publication.
  if (
    !context.isPrerendered &&
    context.cache.enabled &&
    context.request.method === "GET" &&
    response.status === 200 &&
    /^(text\/html|text\/xml|application\/xml)\b/i.test(
      response.headers.get("Content-Type") ?? "",
    ) &&
    !context.request.headers.has("authorization") &&
    !response.headers.has("set-cookie") &&
    !/private|no-store/i.test(response.headers.get("Cache-Control") ?? "")
  ) {
    context.cache.set({ maxAge: 60 });
    response.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  }

  response.headers.set(
    "Content-Security-Policy",
    "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'",
  );
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  // Static routes use public/_headers and have no incoming request at build time.
  const host = context.isPrerendered
    ? undefined
    : context.request.headers.get("host")?.toLowerCase();
  if (
    import.meta.env.PROD &&
    (host === "pompeichurch.in" || host === "pompeichurch.in:443")
  ) {
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  }

  return response;
});
