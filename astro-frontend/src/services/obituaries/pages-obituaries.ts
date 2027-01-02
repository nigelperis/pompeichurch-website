import { getCollection } from "astro:content";
import type { Obituary } from "~/models/obituary";

export async function pagesObituaries(): Promise<Obituary[]> {
  const entries = await getCollection("obituaries");
  return entries
    .sort(
      (a, b) =>
        b.data.dateOfDeath.localeCompare(a.data.dateOfDeath) ||
        (b.data.id ?? Infinity) - (a.data.id ?? Infinity) ||
        a.id.localeCompare(b.id),
    )
    .map(({ id: slug, data }, index) => {
      const createdAt = data.createdAt ?? data.dateOfDeath + "T00:00:00.000Z";
      return {
        id: data.id ?? -(index + 1),
        documentId: slug,
        slug,
        englishName: data.englishName,
        konkaniName: data.konkaniName,
        age: data.age ?? null,
        ward: data.ward ?? null,
        dateOfDeath: data.dateOfDeath,
        relationType: data.relationType ?? null,
        relationNameEn: data.relationNameEn ?? null,
        relationNameKok: data.relationNameKok ?? null,
        funeralDate: data.funeralDate ?? null,
        funeralDetailsUpdatedOn: data.funeralDetailsUpdatedOn ?? null,
        homeTime: data.homeTime ?? null,
        massTime: data.massTime ?? null,
        startsFromChurch: data.startsFromChurch,
        youtubeLink: data.youtubeLink ?? null,
        createdAt,
        updatedAt: data.updatedAt ?? createdAt,
        publishedAt: data.publishedAt ?? createdAt,
        image: data.portrait
          ? {
              url: data.portrait,
              width: data.portraitWidth ?? 340,
              height: data.portraitHeight ?? 400,
              formats: { thumbnail: { url: data.portrait } },
            }
          : null,
      };
    });
}
