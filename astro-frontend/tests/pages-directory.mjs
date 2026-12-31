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
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const officeBearers = (await entries("ex-office-bearers")).sort(
  (a, b) =>
    byText(a.createdAt ?? "9999", b.createdAt ?? "9999") ||
    byText(a.slug, b.slug),
);
const vocations = (await entries("religious-vocations")).sort((a, b) =>
  a.englishName.localeCompare(b.englishName),
);
// Astro escapes these in text and attributes.
const escaped = (value) =>
  value.trim().replaceAll("&", "&amp;").replaceAll('"', "&#34;");
// Names and photos must appear in page order, one section after another.
function inOrder(html, rows, nameKey, path) {
  let last = html.indexOf("<main");
  for (const row of rows) {
    if (row.image) {
      last = html.indexOf(row.image, last + 1);
      assert.ok(last > -1, path + " photo " + row.slug);
    }
    last = html.indexOf(escaped(row[nameKey]), last + 1);
    assert.ok(last > -1, path + " name " + row.slug);
  }
  assert.ok(!html.includes("strapi.pompeichurch.in/uploads/"), path);
}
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
  const officePath = prefix + "/ex-vp-secretaries/";
  const officeHtml = await read(officePath);
  inOrder(
    officeHtml,
    ["Treasurer", "Administrator", "Vice President", "Secretary"].flatMap(
      (role) => officeBearers.filter((entry) => entry.role === role),
    ),
    "name" + lang,
    officePath,
  );
  for (const { startDate } of officeBearers.flatMap((o) => o.terms ?? []))
    assert.ok(officeHtml.includes(startDate.split("-").reverse().join("-")));
  const vocationPath = prefix + "/religious-vocations/";
  inOrder(
    await read(vocationPath),
    ["Priest", "Nun"].flatMap((role) =>
      vocations.filter((entry) => entry.role === role),
    ),
    lang === "Kok" ? "konkaniName" : "englishName",
    vocationPath,
  );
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
    "slides,",
    officeBearers.length,
    "office bearers,",
    vocations.length,
    "vocations",
  );
}
