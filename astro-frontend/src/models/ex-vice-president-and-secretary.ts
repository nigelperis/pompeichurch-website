import { ExOfficeBearersRole } from "~/enums/ex-office-bearers-role";

interface Image {
  url: string;
  width?: number;
  height?: number;
}

interface Terms {
  termNo: number;
  startDate: string;
  endDate: string | null;
}

interface ExVicePresidentsAndSecretaries {
  id: number;
  documentId: string;
  nameEn: string;
  nameKok: string;
  terms: Terms[] | [];
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  image: Image | null;
  role: ExOfficeBearersRole;
}

interface ExVicePresidentsAndSecretariesData {
  data: ExVicePresidentsAndSecretaries[];
  meta: {
    pagination: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
}
export type {
  ExVicePresidentsAndSecretaries,
  ExVicePresidentsAndSecretariesData,
};
