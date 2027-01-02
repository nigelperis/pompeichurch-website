import { ReligiousVocationRole } from "~/enums/religious-vocation-role";

interface ReligiousVocationImage {
  url: string;
  width?: number;
  height?: number;
  alternativeText?: string | null;
}

export interface ReligiousVocation {
  id: number;
  documentId: string;
  englishName: string;
  konkaniName: string;
  role: ReligiousVocationRole | null;
  ward: string;
  englishCongregationName: string | null;
  konkaniCongregationName: string | null;
  englishParentsName: string | null;
  konkaniParentsName: string | null;
  dateOfBirth: string | null;
  dateOfDeath: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  image: ReligiousVocationImage | null;
}

export interface ReligiousVocationData {
  data: ReligiousVocation[];
  meta: {
    pagination: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
}

export interface ReligiousVocationItem {
  name: string;
  role: ReligiousVocationRole | null;
  ward: string;
  congregation: string | null;
  parents: string | null;
  dob: string | null;
  dod: string | null;
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageAlt?: string | null;
}
