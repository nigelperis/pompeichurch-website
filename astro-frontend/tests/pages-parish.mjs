import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const base = process.argv[2] ?? "http://127.0.0.1:4386";
async function read(path) {
  const result = await fetch(base + path);
  assert.equal(result.status, 200, path);
  return result.text();
}
async function collection(name) {
  const dir = "src/content/" + name;
  return Promise.all(
    (await readdir(dir))
      .filter((f) => f.endsWith(".json"))
      .map(async (f) => ({
        slug: f.slice(0, -5),
        ...JSON.parse(await readFile(dir + "/" + f, "utf8")),
      })),
  );
}
const achievements = await collection("achievements");
const magazines = await collection("pompeichem-falkem");
const sitemap = await read("/sitemap.xml");
const checks = [];
for (const lang of ["", "/kok"]) {
  const archive = lang + "/pompeichem-falkem/";
  const listing = lang + "/parishioners-achievements/";
  const home = await read(lang + "/");
  assert.ok(home.includes('id="upcoming-events"'));
  if (base.includes("127.0.0.1") && home.includes("local-check.jpg")) {
    assert.ok(home.includes("Current poster check"));
    assert.ok(!home.includes("Expired check"));
  }
  assert.ok((await read(archive)).includes("/pompeichem-falkem-media/"));
  assert.ok((await read(listing)).includes("/achievements-media/"));
  const year = magazines[0].dateOfPublish.slice(0, 4);
  assert.ok(
    (await read(archive + "?year=" + year)).includes(
      "/pompeichem-falkem-media/",
    ),
  );
  for (const issue of magazines)
    checks.push(async () => {
      const path = archive + issue.slug + "/";
      const page = await read(path);
      assert.ok(page.includes(encodeURI(issue.cover)), path);
      assert.ok(
        page.includes(
          issue.pdf
            ? "/falkem/" +
                createHash("sha256")
                  .update(await readFile("public" + issue.pdf))
                  .digest("hex") +
                ".pdf"
            : issue.pdfUrl?.replaceAll("&", "&amp;") ||
                "/falkem/" + issue.archivePdf + ".pdf",
        ),
        path,
      );
    });
  for (const entry of achievements)
    checks.push(async () => {
      const path = listing + entry.slug + "/";
      assert.ok(sitemap.includes(path + "</loc>"), path);
      const page = await read(path);
      assert.ok(page.includes(encodeURI(entry.cover)), path);
      assert.ok(
        page.includes(
          (lang ? entry.konkaniName : entry.englishName)
            .trim()
            .replaceAll("&", "&amp;"),
        ),
        path,
      );
      if (achievements.length > 1)
        assert.ok(
          achievements.some(
            (a) =>
              a.slug !== entry.slug && page.includes(listing + a.slug + "/"),
          ),
          path,
        );
    });
}
for (let i = 0; i < checks.length; i += 4)
  await Promise.all(checks.slice(i, i + 4).map((check) => check()));
console.log(
  "Verified both homepages and",
  checks.length,
  "localized achievement and magazine pages",
);
