import { getCollection } from "astro:content";
import { ROUTES } from "~/constants/strapi-endpoints";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type {
  GalleryImageResponse,
  GalleryMediaItem,
  Media,
} from "~/models/gallery-image";

const MAX_GALLERY_ITEMS = 30;

async function listGalleryImages(): Promise<GalleryMediaItem[]> {
  if (import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true") {
    const entries = await getCollection("galleryImages");
    entries.sort((a, b) => b.data.createdAt.localeCompare(a.data.createdAt) || b.id.localeCompare(a.id));
    const items: GalleryMediaItem[] = [];
    for (const [index, { id, data }] of entries.entries()) {
      for (const photo of data.image) {
        items.push({
          parentId: index + 1,
          parentDocumentId: id,
          parentTitle: data.title ?? null,
          mediaId: items.length + 1,
          url: photo.url,
          thumbnail: photo.thumbnail,
          width: photo.width,
          height: photo.height,
          alternativeText: photo.alternativeText ?? null,
          name: photo.url.split("/").pop() ?? "",
        });
      }
    }
    return items.slice(0, MAX_GALLERY_ITEMS);
  }
  const queryParams = new URLSearchParams({
    "populate[0]": "image",
    "sort[0]": "createdAt:desc",
    "pagination[page]": "1",
    "pagination[pageSize]": "30",
  });

  const data = await strapiFetch<GalleryImageResponse>({
    endpoint: ROUTES.GALLERY_IMAGES,
    queryParams,
  });

  const galleryEntries = data?.data ?? [];
  const galleryItems: GalleryMediaItem[] = [];

  outer: for (const entry of galleryEntries) {
    const mediaItems = Array.isArray(entry.image)
      ? entry.image
      : entry.image
        ? [entry.image as Media]
        : [];

    if (mediaItems.length === 0) {
      continue;
    }

    for (const media of mediaItems) {
      if (!media?.url) {
        continue;
      }

      galleryItems.push({
        parentId: entry.id,
        parentDocumentId: entry.documentId,
        parentTitle: entry.title,
        mediaId: media.id,
        url: media.url,
        thumbnailUrl:
          media.formats?.medium?.url ??
          media.formats?.small?.url ??
          media.formats?.thumbnail?.url ??
          null,
        thumbnailWidth:
          media.formats?.medium?.width ??
          media.formats?.small?.width ??
          media.formats?.thumbnail?.width ??
          null,
        thumbnailHeight:
          media.formats?.medium?.height ??
          media.formats?.small?.height ??
          media.formats?.thumbnail?.height ??
          null,
        width: media.width,
        height: media.height,
        alternativeText: media.alternativeText,
        name: media.name,
      });

      if (galleryItems.length >= MAX_GALLERY_ITEMS) {
        break outer;
      }
    }
  }

  return galleryItems;
}

export { listGalleryImages };
