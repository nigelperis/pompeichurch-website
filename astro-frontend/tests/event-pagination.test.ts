import { afterEach, expect, test } from "bun:test";
import { GET } from "../src/pages/api/events/find-page";
import { getEventListPageUrl } from "../src/helpers/get-event-list-page-url";
import { Locale } from "../src/enums/locale";

const originalFetch = globalThis.fetch;
const originalUrl = process.env.PUBLIC_STRAPI_URL;
const originalEnvironment = process.env.PUBLIC_ENVIRONMENT;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.PUBLIC_STRAPI_URL;
  else process.env.PUBLIC_STRAPI_URL = originalUrl;
  if (originalEnvironment === undefined) delete process.env.PUBLIC_ENVIRONMENT;
  else process.env.PUBLIC_ENVIRONMENT = originalEnvironment;
});

// Exercise the browser helper and API together, without a running server.
for (const locale of [Locale.EN, Locale.KOK]) {
  test(`event 101 stays on page 17 in ${locale}, including association searches`, async () => {
    process.env.PUBLIC_STRAPI_URL = "https://cms.example";
    const queries: URLSearchParams[] = [];
    globalThis.fetch = (async (input: string) => {
      const url = new URL(input, "https://church.example");
      if (url.pathname === "/api/events/find-page/") {
        return GET({ url } as Parameters<typeof GET>[0]);
      }
      const params = url.searchParams;
      queries.push(params);
      const second = params.get("pagination[page]") === "2";
      return Response.json({
        data: Array.from({ length: second ? 1 : 100 }, (_, i) => ({
          id: second ? 101 : i + 1,
          slug: second ? "parish-feast" : "recent-" + i,
        })),
        meta: { pagination: { pageCount: 2, total: 101 } },
      });
    }) as typeof fetch;

    const prefix = locale === Locale.KOK ? "/kok" : "";
    for (const association of [undefined, "icym"]) {
      queries.length = 0;
      const path = association ? "/associations/icym/events/" : "/events/";
      expect(await getEventListPageUrl(101, locale, association)).toBe(
        prefix + path + "?p=17#parish-feast",
      );
      expect(queries.map((q) => q.get("pagination[page]"))).toEqual(["1", "2"]);
      for (const q of queries) {
        expect(q.get("pagination[pageSize]")).toBe("100");
        expect(q.get("filters[association][slug][$eq]")).toBe(
          association ?? null,
        );
      }
    }
  });
}

test("preview event-page lookup responses are marked noindex", async () => {
  process.env.PUBLIC_ENVIRONMENT = "preview";
  process.env.PUBLIC_STRAPI_URL = "https://cms.example";
  globalThis.fetch = (async () =>
    Response.json({
      data: [{ id: 7, slug: "parish-feast" }],
      meta: { pagination: { pageCount: 1, total: 1 } },
    })) as typeof fetch;

  const response = await GET({
    url: new URL("https://preview.example/api/events/find-page/?id=7"),
  } as Parameters<typeof GET>[0]);

  expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  expect(await response.json()).toEqual({ page: 1, slug: "parish-feast" });
});
