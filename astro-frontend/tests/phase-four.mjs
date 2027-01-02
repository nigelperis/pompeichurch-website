// Read-only checks of an optimised CMS preview. Do not follow the PDF redirect.
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
const base = new URL(process.argv[2] ?? "http://127.0.0.1:4676");
assert.ok(
  ["127.0.0.1", "localhost", "cms-preview.pompeichurch.in"].includes(
    base.hostname,
  ),
);
async function page(path) {
  const response = await fetch(new URL(path, base), { redirect: "error" });
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/, path);
  const body = await response.text();
  assert.match(body, /<meta name="robots" content="noindex/, path);
  return body;
}
const record = async (folder) =>
  (await readdir("src/content/" + folder))
    .find((f) => f.endsWith(".json"))
    .slice(0, -5);
for (const prefix of ["", "/kok"]) {
  for (const route of [
    "parish-priests-and-deacons",
    "parish-finance-committee",
    "religious-vocations",
  ]) {
    const body = await page(prefix + "/" + route + "/");
    const portraits =
      body.match(/<img\b[^>]*src="\/directory-media\/[^>]+>/g) ?? [];
    assert.ok(portraits.length, route);
    for (const tag of portraits)
      assert.match(
        tag,
        /\balt="(?!no alternative|Blank Profile)\s*[^"\s][^"]*"/i,
        route,
      );
    console.log(prefix + "/" + route, portraits.length, "labelled portraits");
  }
  const home = await page(prefix + "/");
  assert.match(home, /DecorativeLights/);
  const gallery = await page(prefix + "/gallery/");
  assert.match(gallery, /data-pswp-src="\/gallery-media\//);
  assert.match(gallery, /src="\/gallery-media\/[a-f0-9]{64}\.webp"/);
  const obituary = prefix + "/obituary/" + (await record("obituaries")) + "/";
  const detail = await page(obituary);
  assert.ok(
    detail.includes(
      'property="og:url" content="https://pompeichurch.in' + obituary + '"',
    ),
  );
  for (const html of [home, await page(prefix + "/obituary/"), detail]) {
    const links = [...html.matchAll(/https:\/\/wa\.me\/\?text=([^"]+)/g)]
      .map((m) => decodeURIComponent(m[1]))
      .filter((s) => s.includes("/obituary/"));
    assert.ok(links.length, "obituary share links");
    assert.ok(
      links.every((link) =>
        link.startsWith(base.origin + prefix + "/obituary/"),
      ),
      links[0],
    );
  }
  const magazine =
    prefix + "/pompeichem-falkem/" + (await record("pompeichem-falkem")) + "/";
  const html = await page(magazine);
  for (const tag of ['rel="canonical" href="', 'property="og:url" content="'])
    assert.ok(
      html.includes(tag + "https://pompeichurch.in" + magazine + '"'),
      magazine,
    );
  const target = html.match(
    /http-equiv="refresh" content="0;url=([^"]+)"/,
  )?.[1];
  assert.ok(target?.startsWith(base.origin + "/falkem/"), target);
  if (base.hostname === "cms-preview.pompeichurch.in") {
    const pdf = await fetch(target, {
      headers: { Range: "bytes=0-4" },
      redirect: "error",
    });
    assert.equal(pdf.status, 206);
    assert.match(pdf.headers.get("x-robots-tag") ?? "", /noindex/);
    assert.equal(await pdf.text(), "%PDF-");
  }
}
console.log("Both locales passed");
