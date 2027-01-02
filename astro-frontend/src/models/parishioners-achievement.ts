import type { BlocksContent } from "@strapi/blocks-react-renderer";

export interface Media {
  url: string;
  width: number;
  height: number;
  formats?: { medium?: { url: string } };
}

interface ParishionersAchievement {
  id: number;
  documentId: string;
  englishName: string;
  konkaniName: string;
  enAchievement: string;
  kokAchievement: string;
  markdown?: { en: string; kok: string };
  enDescription: BlocksContent;
  kokDescription: BlocksContent;
  slug: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  achieverImage?: Media;
}

interface ParishionersAchievementsData {
  data: ParishionersAchievement[];
  meta: {
    pagination: {
      total: number;
      page: number;
      pageSize: number;
      pageCount: number;
    };
  };
}

interface ParishionersAchievementsPagination {
  parishionersAchievements: ParishionersAchievement[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    pageCount: number;
  };
}

export type {
  ParishionersAchievement,
  ParishionersAchievementsData,
  ParishionersAchievementsPagination,
};
