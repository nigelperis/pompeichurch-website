// Run against bun run dev:events. No writes to the CMS or the website.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
const base = process.argv[2] ?? "http://127.0.0.1:4382";
async function read(path) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  return response.text();
}
const files = await readdir("src/content/events");
const entries = JSON.parse(await read("/api/events/sample.json"));
assert.equal(entries.length, files.filter((x) => x.endsWith(".json")).length);
const xml = await read("/sitemap-events.xml");
assert.equal(xml.match(/<loc>/g)?.length, entries.length * 2);
for (const [i, event] of entries.entries()) {
  const { id, slug, eventImage } = event;
  const source = JSON.parse(
    await readFile("src/content/events/" + slug + ".json", "utf8"),
  );
  assert.equal(eventImage.url, source.cover);
  assert.equal(
    (await fetch(base + source.cover, { method: "HEAD" })).status,
    200,
  );
  const page = Math.floor(i / 6) + 1;
  assert.deepEqual(JSON.parse(await read("/api/events/find-page/?id=" + id)), {
    page,
    slug,
  });
  for (const lang of ["", "/kok"]) {
    const path = lang + "/events/" + slug + "/";
    assert.ok(xml.includes(path + "</loc>"), path);
    const html = await read(path);
    assert.ok(html.includes(source.cover), path + " cover");
    assert.ok(
      html
        .replaceAll("&quot;", '"')
        .replaceAll("&#39;", "'")
        .replaceAll("&amp;", "&")
        .includes(lang ? source.konkaniTitle : source.englishTitle),
      path + " title",
    );
    assert.ok(html.includes("noindex"), path + " preview only");
    for (const adjacent of [entries[i - 1], entries[i + 1]])
      if (adjacent)
        assert.ok(
          html.includes(lang + "/events/" + adjacent.slug + "/"),
          path + " navigation",
        );
  }
  console.log("Passed", slug);
}
for (const lang of ["", "/kok"]) {
  const page2 = await read(lang + "/events/?p=2");
  assert.ok(page2.includes(entries[6].slug));
  assert.ok(!page2.includes(entries[0].slug));
}
