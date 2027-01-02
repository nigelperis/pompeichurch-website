import type { RelationType } from "~/enums/obituary";

interface ObituaryImage {
  url: string;
  width: number;
  height: number;
  formats?: {
    thumbnail?: { url: string };
    medium?: { url: string };
  };
}

export interface Obituary {
  id: number;
  documentId: string;
  konkaniName: string | null;
  englishName: string | null;
  slug: string;
  age: number | null;
  relationType: RelationType | null;
  relationNameEn: string | null;
  relationNameKok: string | null;
  youtubeLink: string | null;
  ward: string | null;
  dateOfDeath: string | null;
  funeralDetailsUpdatedOn: string | null;
  homeTime: string | null;
  massTime: string | null;
  funeralDate: string | null;
  startsFromChurch: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  image: ObituaryImage | null;
}

interface ObituaryPagination {
  obituaries: Obituary[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    pageCount: number;
  };
}

interface ObituaryData {
  data: Obituary[];
  meta: {
    pagination: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
}

export type { ObituaryData, ObituaryPagination };
