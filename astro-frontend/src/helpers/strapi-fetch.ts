interface StrapiFetchProps {
  endpoint: `/${string}`;
  queryParams?: URLSearchParams;
}

/**
 * Fetches data from the Strapi API
 * @param endpoint - The endpoint to fetch from (withouth inclusion of api prefix and should always begin with forward slash '/' )
 * @param query - The query parameters to add to the url
 * @returns
 * @example
     const searchParam = new URLSearchParams();
      searchParam.append('populate[0]', 'signature');
      searchParam.append('populate[1]', 'coverImage');
      strapiFetch(\{
        endpoint: '/landing-page-priest-message',
        queryParams:searchParam,
        );
 */
export async function strapiFetch<T>({
  endpoint,
  queryParams,
}: StrapiFetchProps): Promise<T | undefined> {
  if (!import.meta.env.PUBLIC_STRAPI_URL) {
    throw new Error("Strapi Base URL not found!");
  }

  const url = new URL(`/api${endpoint}`, import.meta.env.PUBLIC_STRAPI_URL);

  if (queryParams) {
    for (const [key, value] of queryParams) {
      url.searchParams.append(key, value);
    }
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(
      `Strapi request to ${endpoint} failed (HTTP ${res.status})`,
    );
  }
  const payload = await res.json();
  if (payload?.error) {
    throw new Error(`Strapi returned an error for ${endpoint}`);
  }
  return payload as T;
}
