// Run against a local CMS preview with the original source images.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
const base = process.argv[2] ?? "http://127.0.0.1:4386";
async function read(path) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  assert.ok(!html.includes("strapi.pompeichurch.in/directory-media/"), path);
  return html;
}
async function entries(folder) {
  const dir = "src/content/" + folder + "/";
  return Promise.all(
    (await readdir(dir))
      .filter((f) => f.endsWith(".json"))
      .map(async (f) => ({
        slug: f.slice(0, -5),
        ...JSON.parse(await readFile(dir + f, "utf8")),
      })),
  );
}
const associations = await entries("associations");
const wards = await entries("wards");
const slides = (await entries("carousel")).sort(
  (a, b) => a.position - b.position || a.slug.localeCompare(b.slug),
);
for (const [prefix, lang] of [
  ["", "En"],
  ["/kok", "Kok"],
]) {
  const wardHtml = await read(prefix + "/wards/");
  for (const ward of wards) {
    if (ward.wardLeaderImage)
      assert.ok(wardHtml.includes(ward.wardLeaderImage), ward.wardName);
  }
  for (const group of associations) {
    const page = await read(prefix + "/associations/" + group.slug + "/");
    assert.ok(page.includes(group["name" + lang].split(" ")[0]), group.slug);
    for (const url of [group.groupImage, group.logo].filter(Boolean))
      assert.ok(page.includes(url), url);
  }
  const home = await read(prefix + "/");
  let last = -1;
  for (const slide of slides) {
    const index = home.indexOf(slide.image, last + 1);
    assert.ok(index > last, slide.image);
    last = index;
  }
  console.log(
    lang,
    associations.length,
    "associations,",
    wards.length,
    "wards,",
    slides.length,
    "slides",
  );
}
