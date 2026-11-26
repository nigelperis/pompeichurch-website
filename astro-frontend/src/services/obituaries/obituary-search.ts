import type { Obituary } from "~/models/obituary";
import { createFuzzySearch } from "~/services/search/fuzzy-search";
import type { Obituary } from "~/models/obituary";
import { createFuzzySearch } from "~/services/search/fuzzy-search";
import { listObituaries } from "./list-obituaries";

const fuzzyObituarySearch = createFuzzySearch<Obituary>({
  keys: [
    "konkaniName",
    "englishName",
    "age",
    "relationNameEn",
    "relationNameKok",
  ],
  loadPage: async (page, pageSize) => {
    const result = await listObituaries({ page, pageSize });
    return {
      items: result.obituaries,
      pageCount: result.pagination.pageCount,
    };
  },
});

/**
 * Searches obituary names, age, and relation names, including minor typos.
 *
 * @param query Text to search for.
 * @returns Up to 10 obituaries, ordered by match relevance, with matched field ranges.
 */
export function searchObituaries(query: string) {
  return fuzzyObituarySearch(query);
}
