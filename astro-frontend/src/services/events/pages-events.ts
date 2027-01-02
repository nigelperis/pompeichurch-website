import { getCollection } from "astro:content";
import type { Event } from "~/models/event";

// Use filenames as permanent URLs, including pre-existing Strapi slugs.
export async function pagesEvents(): Promise<Event[]> {
  const entries = await getCollection("events");
  return entries
    .sort(
      (a, b) =>
        b.data.eventDate.localeCompare(a.data.eventDate) ||
        (b.data.createdAt ?? "").localeCompare(a.data.createdAt ?? "") ||
        a.id.localeCompare(b.id),
    )
    .map(({ id: slug, data }, index) => {
      const createdAt = data.createdAt ?? data.eventDate + "T00:00:00.000Z";
      return {
        id: index + 1,
        documentId: slug,
        slug,
        createdAt,
        updatedAt: data.updatedAt ?? createdAt,
        publishedAt: createdAt,
        eventDate: data.eventDate,
        englishTitle: data.englishTitle,
        konkaniTitle: data.konkaniTitle,
        shortDescriptionEn: data.shortDescriptionEn ?? null,
        shortDescriptionKok: data.shortDescriptionKok ?? null,
        facebookLink: data.facebookLink ?? null,
        instagramLink: data.instagramLink ?? null,
        pastoralCommissions: data.pastoralCommissions ?? null,
        associationSlug: data.associationSlug ?? undefined,
        eventImage: {
          url: data.cover,
          width: data.coverWidth ?? 1200,
          height: data.coverHeight ?? 800,
        },
        descriptionEn: null,
        descriptionKok: null,
        markdown: { en: data.bodyEn, kok: data.bodyKok },
      };
    });
}
