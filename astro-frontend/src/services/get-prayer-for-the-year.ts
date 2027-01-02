import { getEntry } from "astro:content";
import { toZonedTime } from "date-fns-tz";
import { ROUTES } from "~/constants/strapi-endpoints";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type {
  PrayerForTheYear,
  PrayerForTheYearData,
} from "~/models/prayer-for-the-year";

async function getPrayerForTheYear(): Promise<PrayerForTheYear | null> {
  if (import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true") {
    const entry = await getEntry("prayerForYear", "main");
    if (!entry) return null;
    const d = entry.data;
    const currentYear = toZonedTime(new Date(), "Asia/Kolkata").getFullYear();
    if (d.year !== undefined && d.year !== currentYear) return null;
    return {
      id: 1,
      documentId: entry.id,
      enTitle: d.enTitle ?? "",
      kokTitle: d.kokTitle ?? "",
      enLogo: null,
      kokLogo: null,
      enPrayer: null,
      kokPrayer: null,
      additionalMedia: [],
      enPrayerMarkdown: d.enPrayer ?? "",
      kokPrayerMarkdown: d.kokPrayer ?? "",
      enLogoPath: d.enLogo ?? "",
      kokLogoPath: d.kokLogo ?? "",
      pagesAdditionalMedia: d.additionalMedia ?? [],
      youtubeLink: d.youtubeLink ?? null,
      moreInfoLink: d.moreInfoLink ?? null,
      createdAt: "",
      updatedAt: "",
      publishedAt: "",
    };
  }

  const queryParams = new URLSearchParams({
    "populate[0]": "kokLogo",
    "populate[1]": "enLogo",
    "populate[2]": "additionalMedia",
  });

  const data = await strapiFetch<PrayerForTheYearData>({
    endpoint: ROUTES.PRAYER_FOR_THE_YEAR,
    queryParams,
  });

  if (!data?.data) {
    return null;
  }

  return data.data;
}

export { getPrayerForTheYear };
