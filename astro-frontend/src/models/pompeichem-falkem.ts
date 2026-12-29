interface CoverImage {
  url: string;
  width: number;
  height: number;
  formats?: { medium?: Pick<CoverImage, "url" | "width" | "height"> };
}
interface PdfFile {
  url: string;
}

export interface PompeichemFalkem {
  id: number;
  documentId: string;
  slug: string;
  dateOfPublish: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  magazineTitle: string | null;
  specialEditionTitle: string | null;
  specialEditionTitleKok: string | null;
  coverImage: CoverImage;
  pdfFile: PdfFile;
}

interface Pagination {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
}

interface Meta {
  pagination: Pagination;
}

interface PompeichemFalkemData {
  data: PompeichemFalkem[];
  meta: Meta;
}

export type { PompeichemFalkemData };
