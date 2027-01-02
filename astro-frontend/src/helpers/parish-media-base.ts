// Pages CMS uploads are served from the website's own origin.
export function parishMediaBase(page: URL) {
  return import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true"
    ? page.origin
    : import.meta.env.PUBLIC_STRAPI_URL;
}
