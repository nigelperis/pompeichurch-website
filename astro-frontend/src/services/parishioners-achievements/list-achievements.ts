import { ROUTES } from "~/constants/strapi-endpoints";
import { strapiFetch } from "~/helpers/strapi-fetch";
import type {
  ParishionersAchievementsData,
  ParishionersAchievementsPagination,
} from "~/models/parishioners-achievement";

/**
 * Fetches a paginated list of Parishioners' Achievements from Strapi.
 *
 * @param {Object} [args] - Optional parameters for fetching the list of achievements.
 * @param {number} [args.page=1] - The page number to retrieve.
 * @param {number} [args.pageSize=25] - The number of achievements per page.
 * @returns {Promise<ParishionersAchievementsPagination>} A promise that resolves to an object containing
 * the list of achievements and pagination metadata.
 */
async function listParishionersAchievements(args?: {
  page?: number;
  pageSize?: number;
  sortBy?: string[];
  filters?: Record<string, any>;
}): Promise<ParishionersAchievementsPagination> {
  const {
    page = 1,
    pageSize = 25,
    sortBy = ["createdAt:desc", "id:desc"],
    filters,
  } = args ?? {};

  if (import.meta.env.PUBLIC_PAGES_PARISH_CONTENT === "true") {
    const { paginate, pagesAchievements } = await import("../pages-parish");
    const rows = await pagesAchievements();
    if (sortBy[0] === "createdAt:asc") rows.reverse();
    const { items, pagination } = paginate(rows, page, pageSize);
    return { parishionersAchievements: items, pagination };
  }

  const queryParams = new URLSearchParams({
    "populate[0]": "achieverImage",
    "pagination[page]": String(page),
    "pagination[pageSize]": String(pageSize),
  });

  sortBy.forEach((sort, index) => queryParams.append(`sort[${index}]`, sort));

  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      if ((key === "$or" || key === "$and") && Array.isArray(value)) {
        value.forEach((condition, index) => {
          Object.entries(condition).forEach(([field, operators]) => {
            Object.entries(operators as Record<string, any>).forEach(
              ([operator, filterValue]) => {
                queryParams.append(
                  `filters[${key}][${index}][${field}][${operator}]`,
                  String(filterValue),
                );
              },
            );
          });
        });
        return;
      }

      if (typeof value === "object" && value !== null) {
        Object.entries(value).forEach(([operator, filterValue]) => {
          queryParams.append(
            `filters[${key}][${operator}]`,
            String(filterValue),
          );
        });
      } else {
        queryParams.append(`filters[${key}]`, String(value));
      }
    });
  }

  const data = await strapiFetch<ParishionersAchievementsData>({
    endpoint: ROUTES.PARISHIONERS_ACHIEVEMENTS,
    queryParams,
  });

  return {
    parishionersAchievements: data?.data ?? [],
    pagination: data?.meta?.pagination ?? {
      total: 0,
      page,
      pageSize,
      pageCount: 0,
    },
  };
}

export { listParishionersAchievements };
