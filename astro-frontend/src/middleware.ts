import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();

  response.headers.set(
    "Content-Security-Policy",
    "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'",
  );
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  const host = context.request.headers.get("host")?.toLowerCase();
  if (
    import.meta.env.PROD &&
    (host === "pompeichurch.in" || host === "pompeichurch.in:443")
  ) {
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  }

  return response;
});
