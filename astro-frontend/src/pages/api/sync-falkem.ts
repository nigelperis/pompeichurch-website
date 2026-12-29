import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

// Serialized by the CMS preview deployment job. Only accept PDFs already
// referenced by this build, with a fresh per-build credential.
export const POST: APIRoute = async ({ request }) => {
  const expected = import.meta.env.PUBLIC_FALKEM_SYNC_HASH;
  const token = request.headers.get("x-falkem-sync");
  const digest = request.headers.get("x-pdf-sha256");
  const hash = async (bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) =>
    Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
  if (
    !expected ||
    !token ||
    !digest ||
    import.meta.env.PUBLIC_PAGES_PARISH_CONTENT !== "true" ||
    (await hash(new TextEncoder().encode(token))) !== expected ||
    !(await getCollection("magazines")).some(
      ({ data }) => data.uploadHash === digest,
    )
  )
    return new Response(null, { status: 404 });
  const { env } = await import("cloudflare:workers");
  const bucket = env.FALKEM;
  if (!bucket) return new Response(null, { status: 503 });
  const key = "falkem/" + digest + ".pdf";
  if (await bucket.head(key)) return new Response(null, { status: 204 });
  const size = Number(request.headers.get("content-length"));
  if (!size || size > 20_000_000 || !request.body)
    return new Response(null, { status: 413 });
  let used = 0;
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ cursor });
    for (const item of page.objects) used += item.size;
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  if (used + size > 8_000_000_000)
    return new Response("8 GB CMS storage limit reached", { status: 507 });
  await bucket.put(
    key,
    request.body as unknown as import("@cloudflare/workers-types").ReadableStream,
    {
      sha256: digest,
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: "application/pdf" },
    },
  );
  return new Response(null, { status: 201 });
};
