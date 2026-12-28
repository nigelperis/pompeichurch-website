import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
const base = process.argv[2] ?? "http://127.0.0.1:4384";
async function read(path) {
  const res = await fetch(base + path);
  assert.equal(res.status, 200, path);
  return res.text();
}
const dir = "src/content/obituaries";
const rows = JSON.parse(await read("/api/obituaries.json"));
assert.equal(
  rows.length,
  (await readdir(dir)).filter((x) => x.endsWith(".json")).length,
);
const xml = await read("/sitemap-obituaries.xml");
assert.equal(xml.match(/<loc>/g)?.length, rows.length * 2);
for (const [index, row] of rows.entries()) {
  const source = JSON.parse(
    await readFile(dir + "/" + row.slug + ".json", "utf8"),
  );
  if (index) assert.ok(rows[index - 1].dateOfDeath >= row.dateOfDeath);
  for (const key of [
    "age",
    "ward",
    "dateOfDeath",
    "relationType",
    "relationNameEn",
    "relationNameKok",
    "funeralDate",
    "homeTime",
    "massTime",
    "youtubeLink",
    "funeralDetailsUpdatedOn",
  ])
    assert.equal(row[key], source[key] ?? null, row.slug + " " + key);
  assert.equal(row.startsFromChurch, source.startsFromChurch ?? false);
  if (source.portrait) {
    assert.equal(row.image.url, source.portrait);
    assert.equal(
      (await fetch(base + encodeURI(source.portrait), { method: "HEAD" }))
        .status,
      200,
    );
  }
  for (const lang of ["", "/kok"]) {
    const path = lang + "/obituary/" + row.slug + "/";
    assert.ok(xml.includes(path + "</loc>"), path);
    const html = await read(path);
    assert.ok(
      html.includes(lang ? source.konkaniName : source.englishName),
      path + " name",
    );
    if (source.portrait)
      assert.ok(html.includes(encodeURI(source.portrait)), path + " photo");
  }
}
for (const lang of ["", "/kok"]) {
  const first = rows[0];
  const prefix = lang + "/obituary/";
  assert.ok((await read(lang + "/")).includes(first.slug));
  assert.ok((await read(prefix)).includes(first.slug));
  if (rows.length > 6)
    assert.ok((await read(prefix + "?p=2")).includes(rows[6].slug));
  const sample = rows.find((row) => row.ward);
  const ward = sample.ward.toLowerCase().replaceAll(" ", "-");
  const filtered = await read(prefix + "ward/" + ward + "/");
  assert.ok(filtered.includes(sample.slug));
  const outside = rows.find((row) => row.ward !== sample.ward);
  if (outside) assert.ok(!filtered.includes(outside.slug));
}
console.log(
  "Verified",
  rows.length,
  "bilingual obituaries, portraits, homepage, filters, pagination and sitemap",
);
