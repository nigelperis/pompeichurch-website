import { ROUTES } from "~/constants/strapi-endpoints";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type {
  PompeichemFalkem,
  PompeichemFalkemData,
} from "~/models/pompeichem-falkem";

type ListMagazinesArgs = {
  page?: number;
  pageSize?: number;
  slug?: string;
  sortBy?: string;
  year?: number | string;
};

type ListMagazinesResult = {
  magazines: PompeichemFalkemData["data"];
  pagination: PompeichemFalkemData["meta"]["pagination"];
};

const DEFAULT_SORT = "dateOfPublish:desc";
async function listMagazines(
  args?: ListMagazinesArgs,
): Promise<ListMagazinesResult> {
  const {
    page = 1,
    pageSize = 25,
    slug,
    sortBy = DEFAULT_SORT,
    year,
  } = args ?? {};

  if (import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true") {
    const { paginate, pagesMagazines } = await import("./pages-parish");
    const rows = (await pagesMagazines()).filter(
      (issue) =>
        (!slug || issue.slug === slug) &&
        (!year || issue.dateOfPublish.startsWith(String(year) + "-")),
    );
    if (sortBy === "dateOfPublish:asc") rows.reverse();
    const { items, pagination } = paginate(rows, page, pageSize);
    return { magazines: items, pagination };
  }

  const queryParams = buildMagazineQueryParams({
    page,
    pageSize,
    slug,
    sortBy,
    year,
  });

  const data = await strapiFetch<PompeichemFalkemData>({
    endpoint: ROUTES.POMPEICHEM_FALKEM,
    queryParams,
  });

  return {
    magazines: data?.data ?? [],
    pagination:
      data?.meta?.pagination ??
      ({ total: 0, page, pageSize, pageCount: 0 } as const),
  };
}

async function getMagazineBySlug(
  slug: string,
): Promise<PompeichemFalkem | undefined> {
  if (!slug) return undefined;

  const { magazines } = await listMagazines({
    page: 1,
    pageSize: 1,
    slug,
  });

  return magazines[0];
}

// The year selector and pinned centenary issue both need the full issue order.
export async function magazineArchive() {
  const issues: PompeichemFalkem[] = [];
  let page = 1;
  let pageCount: number;
  do {
    const { magazines, pagination } = await listMagazines({
      page,
      pageSize: 100,
    });
    issues.push(...magazines);
    pageCount = pagination.pageCount;
    page++;
  } while (page <= pageCount);
  return issues;
}

export { getMagazineBySlug, listMagazines };

function buildMagazineQueryParams({
  page,
  pageSize,
  slug,
  sortBy,
  year,
}: Required<Pick<ListMagazinesArgs, "page" | "pageSize" | "sortBy">> &
  Pick<ListMagazinesArgs, "slug" | "year">): URLSearchParams {
  const queryParams = new URLSearchParams({
    "populate[coverImage][fields][0]": "url",
    "populate[coverImage][fields][1]": "width",
    "populate[coverImage][fields][2]": "height",
    "populate[coverImage][fields][3]": "formats",
    "populate[pdfFile][fields][0]": "url",
    "sort[0]": sortBy,
    "sort[1]": "id:desc",
    "pagination[page]": String(page),
    "pagination[pageSize]": String(pageSize),
  });

  const parsedYear = typeof year === "string" ? parseInt(year, 10) : year;
  if (typeof parsedYear === "number" && !Number.isNaN(parsedYear)) {
    queryParams.set("filters[dateOfPublish][$gte]", `${parsedYear}-01-01`);
    queryParams.set("filters[dateOfPublish][$lte]", `${parsedYear}-12-31`);
  }

  if (slug) {
    queryParams.set("filters[slug][$eq]", slug);
  }

  return queryParams;
}
