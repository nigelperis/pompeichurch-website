// Run against a CMS preview build with PUBLIC_STRAPI_URL empty.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:4672");
assert.ok(
  ["127.0.0.1", "localhost", "cms-preview.pompeichurch.in"].includes(
    base.hostname,
  ),
);
const paths = [
  "",
  "contact/",
  "prayer-corner/",
  "gallery/",
  "wards/",
  "parish-priests-and-deacons/",
  "parish-pastoral-council/",
  "parish-finance-committee/",
  "parish-pastoral-commissions/",
  "parish-pastoral-commissions/events/",
  "religious-vocations/",
  "ex-vp-secretaries/",
  "events/",
  "obituary/",
  "parishioners-achievements/",
  "pompeichem-falkem/",
];
const routes = [
  "sitemap.xml",
  "sitemap-index.xml",
  "sitemap-events.xml",
  "sitemap-obituaries.xml",
  "api/events/sample.json",
  "api/obituaries.json",
  ...paths,
  ...paths.map((path) => "kok/" + path),
];
for (const path of routes) {
  const response = await fetch(new URL(path, base), { redirect: "error" });
  assert.equal(response.status, 200, path);
  const body = await response.text();
  assert.doesNotMatch(body, /strapi\.pompeichurch\.in|\/uploads\//i, path);
  if (path.endsWith(".json")) JSON.parse(body);
  else if (!path.endsWith(".xml")) {
    assert.match(body, /<main\b/, path);
    assert.match(body, /noindex/, path);
  }
}
const root = "src/content/";
const files = (await readdir(root, { recursive: true })).filter((f) =>
  f.endsWith(".json"),
);
const ids = new Set(files.map((f) => f.slice(0, -5)));
for (const file of files) {
  const item = JSON.parse(await readFile(root + file, "utf8"));
  if (item.associationSlug)
    assert.ok(ids.has("associations/" + item.associationSlug), file);
  if (item.coordinatorName)
    assert.ok(ids.has("pastoral-core-committee/" + item.coordinatorName), file);
}
console.log(
  "Verified",
  routes.length,
  "routes and references in",
  files.length,
  "records",
);
