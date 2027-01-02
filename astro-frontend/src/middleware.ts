import { defineMiddleware } from "astro:middleware";

// Apply cache policy after rendering so redirects, errors and private responses
// never inherit a public lifetime from a route rule.
const contentTTL = 60;
const sectionTags: Record<string, string> = {
  "/": "homepage",
  "/events": "events",
  "/obituary": "obituaries",
  "/parishioners-achievements": "achievements",
  "/pompeichem-falkem": "magazines",
};

export const onRequest = defineMiddleware(async (context, next) => {
  // Rehearse old Strapi media links only on the CMS preview hostname.
  if (
    context.url.hostname === "cms-preview.pompeichurch.in" &&
    context.url.pathname.startsWith("/uploads/") &&
    ["GET", "HEAD"].includes(context.request.method)
  ) {
    const uploads: Record<string, string> = (await import("./legacy-uploads.json")).default;
    const file = context.url.pathname.slice("/uploads/".length);
    const key = Object.hasOwn(uploads, file)
      ? file
      : file.replace(/^(thumbnail|small|medium|large)_/, "");
    if (Object.hasOwn(uploads, key)) {
      return new Response(null, {
        status: 302,
        headers: { Location: uploads[key], "X-Robots-Tag": "noindex, nofollow" },
      });
    }
  }
  const response = await next();

  if (
    import.meta.env.PUBLIC_ENVIRONMENT !== "production" &&
    import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true"
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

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
    const path =
      url.pathname.replace(/^\/kok(?=\/|$)/, "").replace(/\/$/, "") || "/";
    const tag = sectionTags[path];
    context.cache.set({
      maxAge: contentTTL,
      tags: tag ? [url.pathname, tag] : [url.pathname],
    });
    response.headers.set(
      "Cache-Control",
      `public, max-age=0, s-maxage=${contentTTL}, must-revalidate`,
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
