interface Media {
  url: string;
  width: number;
  height: number;
  name: string;
  alternativeText: string | null;
  mime: string;
}

export interface UpcomingEvent {
  id: number;
  documentId: string;
  eventDate: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  eventImage: Media;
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

interface UpcomingEventsData {
  data: UpcomingEvent[];
  meta: Meta;
}

export type { UpcomingEventsData };
