import type { Core } from "@strapi/strapi";

const origin = "https://strapi.pompeichurch.in";
const sitemap = "/sitemap-magazines.xml";

// Keep the static deny-all policy for other hosts and unpublished uploads.
export default (_config: unknown, { strapi }: { strapi: Core.Strapi }) => {
  return async (ctx, next) => {
    if (
      !["/robots.txt", sitemap].includes(ctx.path) ||
      !["GET", "HEAD"].includes(ctx.method) ||
      process.env.NODE_ENV !== "production" ||
      ctx.hostname !== new URL(origin).hostname
    ) {
      return next();
    }

    const issues = await strapi.documents("api::pompeichem-falkem.pompeichem-falkem").findMany({
      status: "published",
      fields: ["dateOfPublish"],
      populate: { pdfFile: { fields: ["url", "mime"] } },
    });
    const paths = new Set<string>();
    for (const { pdfFile } of issues) {
      if (!pdfFile?.url || pdfFile.mime !== "application/pdf") continue;
      const url = new URL(pdfFile.url, origin);
      if (url.origin !== origin || url.search || url.hash) continue;
      // Only exact file paths, without XML delimiters or robots wildcards.
      if (/^\/uploads\/[a-z0-9_.%-]+\.pdf$/i.test(url.pathname)) {
        paths.add(url.pathname);
      }
    }

    ctx.set("Cache-Control", "public, max-age=900");
    if (ctx.path === "/robots.txt") {
      ctx.type = "text/plain";
      ctx.body = [
        "User-agent: *",
        "Disallow: /",
        `Allow: ${sitemap}$`,
        ...Array.from(paths, (path) => `Allow: ${path}$`),
        `Sitemap: ${origin}${sitemap}`,
        "",
      ].join("\n");
      return;
    }

    ctx.type = "application/xml";
    ctx.body = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...Array.from(paths, (path) => `  <url><loc>${origin}${path}</loc></url>`),
      "</urlset>",
    ].join("\n");
  };
};
