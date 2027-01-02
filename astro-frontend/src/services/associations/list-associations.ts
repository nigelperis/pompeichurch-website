import { ROUTES } from "~/constants/strapi-endpoints";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type {
  Association,
  AssociationListResponse,
} from "~/models/association";
import { Locale } from "~/enums/locale";

async function listAssociations(args?: {
  locale?: Locale;
}): Promise<Pick<Association, "slug" | "name" | "updatedAt">[]> {
  const { locale } = args || {};
  if (import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true") {
    const { pagesAssociations } = await import("~/services/pages-directory");
    return pagesAssociations(locale);
  }
  const params = new URLSearchParams({
    "fields[0]": "slug",
    "fields[1]": "name",
    "fields[2]": "updatedAt",
    "pagination[page]": "1",
    "pagination[pageSize]": "100",
    "sort[0]": "createdAt:asc",
  });
  if (locale) params.append("locale", locale);

  const res = await strapiFetch<AssociationListResponse>({
    endpoint: ROUTES.ASSOCIATIONS,
    queryParams: params,
  });

  return (res?.data ?? []).map(({ slug, name, updatedAt }) => ({
    slug,
    name,
    updatedAt,
  }));
}

export { listAssociations };
