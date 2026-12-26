import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();

  const method = context.request.method;
  const url = new URL(context.request.url);
  const hasSensitiveQuery =
    url.searchParams.has("code") ||
    url.searchParams.has("token") ||
    url.searchParams.has("authorization");

  // Only shared, successful pages. Never cache a missing slug before publication.
  if (
    !context.isPrerendered &&
    context.cache.enabled &&
    method === "GET" &&
    !hasSensitiveQuery &&
    response.status === 200 &&
    /^(text\/html|text\/xml|application\/xml)\b/i.test(
      response.headers.get("Content-Type") ?? "",
    ) &&
    !context.request.headers.has("authorization") &&
    !response.headers.has("set-cookie") &&
    !/private|no-store/i.test(response.headers.get("Cache-Control") ?? "")
  ) {
    context.cache.set({
      maxAge: 300,
      swr: 900,
      tags: [url.pathname],
    });
    response.headers.set(
      "Cache-Control",
      "public, max-age=60, s-maxage=300, stale-while-revalidate=900",
    );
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
