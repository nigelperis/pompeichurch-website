import { ROUTES } from "~/constants/strapi-endpoints";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type {
  Obituary,
  ObituaryData,
  ObituaryPagination,
} from "~/models/obituary";

/**
 * Fetches a paginated list of obituaries from Strapi.
 *
 * @param {Object} [args] - Optional parameters for fetching obituaries.
 * @param {number} [args.page=1] - The page number to retrieve.
 * @param {number} [args.pageSize=25] - The number of obituaries per page.
 * @param {string} [args.sortBy='dateOfDeath:desc'] - The sorting order of the obituaries.
 * @returns {Promise<ObituaryPagination>} A promise that resolves to an object containing obituaries and pagination details.
 */
async function listObituaries(args?: {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  ward?: string;
  filters?: Record<string, any>;
}): Promise<ObituaryPagination> {
  const {
    page = 1,
    pageSize = 25,
    sortBy = "dateOfDeath:desc",
    ward,
    filters,
  } = args ?? {};

  if (import.meta.env.PUBLIC_PAGES_OBITUARIES === "true") {
    let entries: Obituary[];
    if (import.meta.env.SSR) {
      const { pagesObituaries } = await import("./pages-obituaries");
      entries = await pagesObituaries();
    } else {
      const response = await fetch("/api/obituaries.json");
      if (!response.ok) throw new Error("Unable to load obituary search");
      entries = await response.json();
    }
    const slug = filters?.slug?.$eq;
    const matches = entries.filter(
      (item) =>
        (!ward || item.ward?.toLowerCase() === ward.toLowerCase()) &&
        (slug === undefined || item.slug === slug),
    );
    if (sortBy === "dateOfDeath:asc") matches.reverse();
    return {
      obituaries: matches.slice((page - 1) * pageSize, page * pageSize),
      pagination: {
        page,
        pageSize,
        total: matches.length,
        pageCount: Math.ceil(matches.length / pageSize),
      },
    };
  }

  const queryParams = new URLSearchParams({
    "populate[0]": "image",
    "sort[0]": sortBy,
    "sort[1]": "id:desc",
    "pagination[page]": String(page),
    "pagination[pageSize]": String(pageSize),
  });

  if (ward) {
    queryParams.append("filters[ward][$eqi]", ward); // case-insensitive
  }

  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      if ((key === "$or" || key === "$and") && Array.isArray(value)) {
        value.forEach((condition, index) => {
          Object.entries(condition).forEach(([field, ops]) => {
            Object.entries(ops as Record<string, any>).forEach(([op, val]) => {
              queryParams.append(
                `filters[${key}][${index}][${field}][${op}]`,
                String(val),
              );
            });
          });
        });
        return;
      }

      const keyPath = key.includes(".") ? key.replaceAll(".", "][") : key;

      if (typeof value === "object" && value !== null) {
        Object.entries(value).forEach(([op, val]) => {
          queryParams.append(`filters[${keyPath}][${op}]`, String(val));
        });
      } else {
        queryParams.append(`filters[${keyPath}]`, String(value));
      }
    });
  }

  const data = await strapiFetch<ObituaryData>({
    endpoint: ROUTES.OBITUARIES,
    queryParams,
  });

  return {
    obituaries: data?.data ?? [],
    pagination: data?.meta?.pagination ?? {
      total: 0,
      page,
      pageSize,
      pageCount: 0,
    },
  };
}

export { listObituaries };
