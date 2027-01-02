import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

const missing = () => new Response(null, { status: 404 });

const serve: APIRoute = async ({ params, request }) => {
  const digest = params.digest;
  if (
    import.meta.env.PUBLIC_PAGES_PARISH_CONTENT !== "true" ||
    !digest ||
    !/^[a-f0-9]{64}$/.test(digest)
  )
    return missing();
  const issue = (await getCollection("magazines")).find(
    ({ data }) =>
      (data.uploadHash || (!data.pdfUrl && data.archivePdf)) === digest,
  );
  if (!issue) return missing();
  const { env } = await import("cloudflare:workers");
  const bucket = env.FALKEM;
  if (!bucket) return missing();
  const key = "falkem/" + digest + ".pdf";
  const range = request.headers.get("range");
  const obj = await bucket.get(
    key,
    range
      ? {
          range:
            request.headers as unknown as import("@cloudflare/workers-types").Headers,
        }
      : {},
  );
  // Keep freshly uploaded issues available during the post-deploy copy.
  if (!obj && issue.data.pdf)
    return new Response(null, {
      status: 302,
      headers: {
        Location: encodeURI(issue.data.pdf),
        "Cache-Control": "no-store",
      },
    });
  if (!obj) return missing();
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition":
      'inline; filename="' + encodeURIComponent(issue.id) + '.pdf"',
    "Cache-Control": "public, max-age=86400, immutable",
    "Accept-Ranges": "bytes",
    ETag: obj.httpEtag,
  });
  if (request.headers.get("if-none-match") === obj.httpEtag)
    return new Response(null, { status: 304, headers });
  const part = obj.range;
  let status = 200;
  if (
    range &&
    part &&
    "offset" in part &&
    part.offset !== undefined &&
    "length" in part &&
    part.length !== undefined
  ) {
    status = 206;
    headers.set(
      "Content-Range",
      "bytes " +
        part.offset +
        "-" +
        (part.offset + part.length - 1) +
        "/" +
        obj.size,
    );
    headers.set("Content-Length", String(part.length));
  } else headers.set("Content-Length", String(obj.size));
  return new Response(
    request.method === "HEAD" ? null : (obj.body as unknown as ReadableStream),
    { status, headers },
  );
};
export const GET = serve;
export const HEAD = serve;
