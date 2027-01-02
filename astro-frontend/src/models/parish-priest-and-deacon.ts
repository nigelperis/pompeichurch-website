import { Locale } from "~/enums/locale";
import { ClergyRole } from "~/enums/clergy-role";

interface Image {
  url: string;
  width: number;
  height: number;
  alternativeText?: string | null;
  formats?: { medium?: { url: string } };
}

interface ParishPriestsAndDeacons {
  id: number;
  documentId: string;
  name: string;
  sNo: number;
  servicePeriod: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  locale: Locale;
  image?: Image;
  role: ClergyRole;
}

interface ParishPriestsAndDeaconsData {
  data: ParishPriestsAndDeacons[];
  meta: {
    pagination: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
}

export type { ParishPriestsAndDeacons, ParishPriestsAndDeaconsData };
