/**
 * An item returned by fuzzy search and the search ranges that matched it.
 */
export interface FuzzySearchResult<T> {
  item: T;
  matches: readonly SearchMatch[];
}

export interface SearchMatch {
  key: string;
  indices: readonly (readonly [number, number])[];
}

interface SearchPage<T> {
  items: T[];
  pageCount: number;
}

interface FuzzySearchOptions<T extends object> {
  keys: readonly (keyof T & string)[];
  loadPage: (
    page: number,
    pageSize: number,
    scope?: string,
  ) => Promise<SearchPage<T>>;
  pageSize?: number;
  resultLimit?: number;
  cacheTtlMs?: number;
}

interface CachedSearchIndex<T> {
  expiresAt: number;
  promise: Promise<T[]>;
}

const normalizeSearchText = (value: string) =>
  value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const getSearchWords = (value: string) =>
  normalizeSearchText(value).match(/\p{L}[\p{L}\p{N}]*/gu) ?? [];

function levenshteinDistance(left: string, right: string): number {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
    const current = [leftIndex];

    for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] +
          (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
    }

    previous = current;
  }

  return previous[right.length];
}

function getAllowedTypoCount(word: string): number {
  if (word.length <= 3) return 0;
  if (word.length <= 6) return 1;
  if (word.length <= 10) return 2;
  return 3;
}

function getMatchIndices(
  text: string,
  matchedText: string,
): readonly (readonly [number, number])[] {
  if (!matchedText) return [];

  const textLower = text.toLocaleLowerCase();
  const matchLower = matchedText.toLocaleLowerCase();
  const start = textLower.indexOf(matchLower);
  if (start < 0) return [];

  return [[start, start + matchedText.length - 1] as const];
}

function findWordMatch(text: string, query: string) {
  const normalizedText = normalizeSearchText(text);
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedText || !normalizedQuery) return null;

  if (normalizedText === normalizedQuery) {
    return { rank: 100, matchedText: text };
  }

  if (normalizedText.startsWith(normalizedQuery)) {
    return { rank: 95, matchedText: text.slice(0, query.length) };
  }

  const textWords = getSearchWords(text);
  const queryWords = getSearchWords(query);
  if (!queryWords.length) return null;

  if (
    queryWords.every((queryWord) =>
      textWords.some((textWord) => textWord === queryWord),
    )
  ) {
    const exactQueryWords = new Set(queryWords);
    const exactWord = textWords.find((word) =>
      exactQueryWords.has(word),
    );
    return exactWord
      ? { rank: 90, matchedText: exactWord }
      : null;
  }

  if (normalizedText.includes(normalizedQuery)) {
    return { rank: 85, matchedText: normalizedQuery };
  }

  if (
    queryWords.every((queryWord) =>
      textWords.some(
        (textWord) =>
          textWord.startsWith(queryWord) && queryWord.length >= 3,
      ),
    )
  ) {
    const prefixWord = textWords.find((textWord) =>
      queryWords.some(
        (queryWord) =>
          textWord.startsWith(queryWord) && queryWord.length >= 3,
      ),
    );
    return prefixWord
      ? { rank: 80, matchedText: prefixWord }
      : null;
  }

  const typoMatches = queryWords.map((queryWord) =>
    textWords
      .map((textWord) => ({
        textWord,
        distance: levenshteinDistance(queryWord, textWord),
      }))
      .filter(
        ({ textWord, distance }) =>
          distance > 0 &&
          distance <= getAllowedTypoCount(queryWord) &&
          textWord.length >= queryWord.length - getAllowedTypoCount(queryWord),
      )
      .sort((left, right) => left.distance - right.distance)[0],
  );

  if (typoMatches.some((match) => !match)) return null;

  const bestMatch = typoMatches
    .map((match) => match?.textWord)
    .find((word): word is string => Boolean(word));

  return bestMatch
    ? { rank: 70, matchedText: bestMatch }
    : null;
}

/**
 * Creates a paginated fuzzy search that caches a separate index for each scope.
 *
 * @param options Search fields, page loader, and optional page/cache settings.
 * @returns A function that searches the loaded items and returns match ranges.
 */
export function createFuzzySearch<T extends object>({
  keys,
  loadPage,
  pageSize = 100,
  resultLimit = 10,
  cacheTtlMs = 60_000,
}: FuzzySearchOptions<T>) {
  const searchIndexes = new Map<string, CachedSearchIndex<T>>();

  async function loadItems(scope?: string): Promise<T[]> {
    const firstPage = await loadPage(1, pageSize, scope);
    if (firstPage.pageCount <= 1) return firstPage.items;

    const remainingPages = await Promise.all(
      Array.from({ length: firstPage.pageCount - 1 }, async (_, index) =>
        (await loadPage(index + 2, pageSize, scope)).items,
      ),
    );

    return firstPage.items.concat(...remainingPages);
  }

  function getSearchIndex(scope?: string): Promise<T[]> {
    const cacheKey = scope ?? "";
    const cachedIndex = searchIndexes.get(cacheKey);

    if (cachedIndex && cachedIndex.expiresAt > Date.now()) {
      return cachedIndex.promise;
    }

    const promise = loadItems(scope);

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

  return async function search(
    query: string,
    scope?: string,
  ): Promise<FuzzySearchResult<T>[]> {
    const normalizedQuery = query.trim().replace(/\s+/g, " ");
    if (normalizedQuery.length < 2) return [];

    const items = await getSearchIndex(scope);
    const rankedResults = items
      .map((item) => {
        let bestRank = 0;
        const matches: SearchMatch[] = [];

        for (const key of keys) {
          const value = item[key];
          if (value === null || value === undefined) continue;

          const text = String(value);
          const match = findWordMatch(text, normalizedQuery);
          if (!match) continue;

          bestRank = Math.max(bestRank, match.rank);
          const indices = getMatchIndices(text, match.matchedText);
          matches.push({ key, indices });
        }

        return { item, rank: bestRank, matches };
      })
      .filter((result) => result.rank > 0)
      .sort((left, right) => right.rank - left.rank);

    return rankedResults.slice(0, resultLimit).map(({ item, matches }) => ({
      item,
      matches,
    }));
  };
}
