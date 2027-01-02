import { getCollection } from "astro:content";
import { ROUTES } from "~/constants/strapi-endpoints";
import { Locale } from "~/enums/locale";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type {
  PopesIntention,
  PopesIntentionsResponse,
} from "~/models/popes-intention";

/**
 * Fetches the Pope's monthly intention from Pages CMS or Strapi.
 *
 * @param {Locale} [locale=Locale.EN] - The locale in which to fetch the Pope's intention (default is English).
 * @returns {Promise<PopesIntention | null>} A promise that resolves to the Pope's intention or `null` if not found.
 */
async function fetchPopesIntention(
  locale: Locale = Locale.EN,
): Promise<PopesIntention[] | null> {
  if (import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true") {
    const entries = await getCollection("popesIntentions");
    return entries.sort((a, b) => b.data.year - a.data.year || b.data.month.localeCompare(a.data.month)).map(({ id, data }, index) => ({
      id: index + 1,
      documentId: id,
      createdAt: "",
      updatedAt: "",
      publishedAt: "",
      locale,
      month: `${data.year}-${data.month}`,
      monthlyIntention: null,
      monthlyIntentionMarkdown: (locale === Locale.KOK ? data.monthlyIntentionKok : data.monthlyIntentionEn) ?? "",
    }));
  }

  const queryParams = new URLSearchParams({
    locale: locale,
  });

  const data = await strapiFetch<PopesIntentionsResponse>({
    endpoint: ROUTES.POPES_INTENTION,
    queryParams,
  });

  if (!data?.data) {
    return null;
  }

  return data.data;
}

export { fetchPopesIntention };
