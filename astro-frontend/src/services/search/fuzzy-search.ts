import Fuse, { type FuseResultMatch } from "fuse.js";

/**
 * An item returned by fuzzy search and the Fuse.js ranges that matched it.
 */
export interface FuzzySearchResult<T> {
  item: T;
  matches: readonly FuseResultMatch[];
}

interface SearchPage<T> {
  items: T[];
  pageCount: number;
}

interface FuzzySearchOptions<T extends object> {
  /** Object fields to include in the fuzzy search. */
  keys: readonly (keyof T & string)[];
  /** Loads one page of items, optionally scoped to a subset of the data. */
  loadPage: (
    page: number,
    pageSize: number,
    scope?: string,
  ) => Promise<SearchPage<T>>;
  /** Number of items to request per page. Defaults to 100. */
  pageSize?: number;
  /** Maximum number of matches returned per query. Defaults to 10. */
  resultLimit?: number;
  /** How long to reuse a loaded search index, in milliseconds. Defaults to 60 seconds. */
  cacheTtlMs?: number;
  /** Fuse.js match threshold; lower values require closer matches. Defaults to 0.35. */
  threshold?: number;
  /** Optional stable tiebreaker for equally relevant results. */
  compareTies?: (left: T, right: T) => number;
  preferLiteral?: boolean;
}

interface CachedSearchIndex<T> {
  expiresAt: number;
  promise: Promise<Fuse<T>>;
}

/**
 * Creates a paginated fuzzy search that caches a separate index for each scope.
 *
 * @param options Search fields, page loader, and optional Fuse/cache settings.
 * @returns A function that searches the loaded items and returns match ranges.
 */
export function createFuzzySearch<T extends object>({
  keys,
  loadPage,
  pageSize = 100,
  resultLimit = 10,
  cacheTtlMs = 60_000,
  threshold = 0.35,
  compareTies,
  preferLiteral = false,
}: FuzzySearchOptions<T>) {
  const searchIndexes = new Map<string, CachedSearchIndex<T>>();

  async function loadItems(scope?: string): Promise<T[]> {
    const firstPage = await loadPage(1, pageSize, scope);
    if (firstPage.pageCount <= 1) return firstPage.items;

    const remainingPages = await Promise.all(
      Array.from(
        { length: firstPage.pageCount - 1 },
        async (_, index) => (await loadPage(index + 2, pageSize, scope)).items,
      ),
    );

    return firstPage.items.concat(...remainingPages);
  }

  function getSearchIndex(scope?: string): Promise<Fuse<T>> {
    const cacheKey = scope ?? "";
    const cachedIndex = searchIndexes.get(cacheKey);

    if (cachedIndex && cachedIndex.expiresAt > Date.now()) {
      return cachedIndex.promise;
    }

    const promise = loadItems(scope).then(
      (items) =>
        new Fuse<T>(items, {
          keys: [...keys],
          threshold,
          ignoreLocation: true,
          minMatchCharLength: 2,
          includeMatches: true,
        }),
    );

    searchIndexes.set(cacheKey, {
      expiresAt: Date.now() + cacheTtlMs,
      promise,
    });

    void promise.catch(() => {
      if (searchIndexes.get(cacheKey)?.promise === promise) {
        searchIndexes.delete(cacheKey);
      }
    });

    return promise;
  }

  /**
   * Searches for a normalized query, loading or reusing the index for its scope.
   *
   * @param query Text to search for; queries shorter than two characters return no results.
   * @param scope Optional value used to filter and cache a distinct search index.
   * @returns Up to the configured result limit, ordered by match relevance.
   */
  return async function search(
    query: string,
    scope?: string,
  ): Promise<FuzzySearchResult<T>[]> {
    const normalizedQuery = query.trim().replace(/\s+/g, " ");
    if (normalizedQuery.length < 2) return [];

    const searchIndex = await getSearchIndex(scope);

    const hits = searchIndex.search(normalizedQuery);
    if (preferLiteral) {
      // Keep catalogue order for literal ties and Fuse relevance for typos.
      const q = normalizedQuery.toLowerCase();
      const rank = (item: T) => {
        const titles = keys.map((key) =>
          String(item[key] ?? "")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, " "),
        );
        if (titles.includes(q)) return 0;
        if (titles.some((title) => title.startsWith(q))) return 1;
        return titles.some((title) => title.includes(q)) ? 2 : 3;
      };
      hits.sort((a, b) => {
        const left = rank(a.item),
          right = rank(b.item);
        return left - right ||
          (compareTies
            ? compareTies(a.item, b.item)
            : left < 3
              ? a.refIndex - b.refIndex
              : 0);
      });
    } else if (compareTies) {
      hits.sort((left, right) =>
        (left.score ?? 0) - (right.score ?? 0) ||
        compareTies(left.item, right.item),
      );
    }
    return hits.slice(0, resultLimit).map(({ item, matches }) => ({
      item,
      matches: matches ?? [],
    }));
  };
}
