import { getCollection } from "astro:content";
import type { ParishionersAchievement } from "~/models/parishioners-achievement";
import type { PompeichemFalkem } from "~/models/pompeichem-falkem";
import type { UpcomingEvent } from "~/models/upcoming-event";

export function paginate<T>(rows: T[], page: number, pageSize: number) {
  return {
    items: rows.slice((page - 1) * pageSize, page * pageSize),
    pagination: {
      page,
      pageSize,
      total: rows.length,
      pageCount: Math.ceil(rows.length / pageSize),
    },
  };
}

function metadata(
  slug: string,
  date: string,
  index: number,
  data: { id?: number; createdAt?: string; updatedAt?: string },
) {
  const createdAt = data.createdAt?.startsWith(date)
    ? data.createdAt
    : date + "T00:00:00.000Z";
  return {
    id: data.id ?? -(index + 1),
    documentId: slug,
    slug,
    createdAt,
    updatedAt: data.updatedAt ?? createdAt,
    publishedAt: createdAt,
  };
}

export async function pagesAchievements(): Promise<ParishionersAchievement[]> {
  const entries = await getCollection("achievements");
  return entries
    .map(({ id, data: d }, i) => ({
      ...metadata(id, d.date, i, d),
      englishName: d.englishName,
      konkaniName: d.konkaniName,
      enAchievement: d.enAchievement,
      kokAchievement: d.kokAchievement,
      enDescription: [],
      kokDescription: [],
      markdown: { en: d.bodyEn, kok: d.bodyKok },
      achieverImage: {
        url: d.cover,
        width: d.width ?? 600,
        height: d.height ?? 400,
      },
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
}

export async function pagesMagazines(): Promise<PompeichemFalkem[]> {
  const entries = await getCollection("magazines");
  return entries
    .map(({ id, data: d }, i) => ({
      ...metadata(id, d.dateOfPublish, i, d),
      dateOfPublish: d.dateOfPublish,
      magazineTitle: d.magazineTitle || d.issueName,
      specialEditionTitle: d.specialEditionTitle ?? null,
      specialEditionTitleKok: d.specialEditionTitleKok ?? null,
      coverImage: {
        url: d.cover,
        width: d.width ?? 600,
        height: d.height ?? 800,
      },
      pdfFile: {
        url: d.uploadHash
          ? "/falkem/" + d.uploadHash + ".pdf"
          : d.pdfUrl || "/falkem/" + d.archivePdf + ".pdf",
      },
    }))
    .sort(
      (a, b) => b.dateOfPublish.localeCompare(a.dateOfPublish) || b.id - a.id,
    );
}

export async function pagesUpcoming(today: string): Promise<UpcomingEvent[]> {
  const entries = await getCollection("upcoming");
  return entries
    .filter(({ data }) => data.eventDate >= today)
    .sort(
      (a, b) =>
        a.data.eventDate.localeCompare(b.data.eventDate) ||
        a.id.localeCompare(b.id),
    )
    .map(({ id, data: d }, i) => ({
      ...metadata(id, d.eventDate, i, {}),
      eventDate: d.eventDate,
      eventImage: {
        name: d.title,
        alternativeText: d.title,
        url: d.media,
        width: d.width,
        height: d.height,
        mime: d.video
          ? "video/" + d.media.split(".").pop()?.toLowerCase()
          : "image/" + d.media.split(".").pop()?.toLowerCase(),
      },
    }));
}
