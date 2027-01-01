// Only rewrite the disposable build checkout, never the editor's originals.
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

if (
  process.env.GITHUB_ACTIONS !== "true" ||
  process.env.POMPEI_CMS_PREVIEW !== "true"
)
  throw new Error("Run only in a disposable CMS preview checkout");

const images = new Map();
let saved = 0;
async function optimize(path, max, limitInputPixels = 64000000) {
  const input = await readFile("public" + path);
  const image = sharp(input, { limitInputPixels });
  const meta = await image.metadata();
  const original = { path, width: meta.width, height: meta.height };
  if (meta.pages > 1) return original;
  const { data, info } = await image
    .autoOrient()
    .resize({
      width: max,
      height: max,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });
  if (data.length >= input.length) return original;
  const hash = createHash("sha256").update(data).digest("hex");
  const url = path.slice(0, path.lastIndexOf("/") + 1) + hash + ".webp";
  await writeFile("public" + url, data);
  saved += input.length - data.length;
  return { path: url, width: info.width, height: info.height };
}

for (const [folder, media, field, prefix, max] of [
  ["associations", "directory-media", "groupImage", null, 1920],
  ["associations", "directory-media", "logo", null, 640],
  ["wards", "directory-media", "wardLeaderImage", null, 960],
  ["ex-office-bearers", "directory-media", "image", null, 960],
  ["religious-vocations", "directory-media", "image", null, 960],
  ["carousel", "directory-media", "image", null, 1920],
  ["events", "event-media", "cover", "cover", 1920],
  ["obituaries", "obituary-media", "portrait", "portrait", 960],
  ["achievements", "achievements-media", "cover", "", 1600],
  ["pompeichem-falkem", "pompeichem-falkem-media", "cover", "", 1600],
  ["upcoming-events", "upcoming-media", "media", null, 2400],
]) {
  const dir = "src/content/" + folder;
  for (const file of await readdir(dir)) {
    if (!file.endsWith(".json")) continue;
    const filename = dir + "/" + file;
    const entry = JSON.parse(await readFile(filename, "utf8"));
    const path = entry[field];
    if (!path || !/\.(jpe?g|png|webp|avif)$/i.test(path)) continue;
    if (
      !path.startsWith("/" + media + "/") ||
      /[/\\]/.test(path.slice(media.length + 2))
    )
      throw new Error("Invalid media path in " + filename);
    if (!images.has(path)) images.set(path, await optimize(path, max));
    const result = images.get(path);
    entry[field] = result.path;
    if (prefix !== null) {
      entry[prefix ? prefix + "Width" : "width"] = result.width;
      entry[prefix ? prefix + "Height" : "height"] = result.height;
    }
    await writeFile(filename, JSON.stringify(entry, null, 2) + "\n");
  }
}
// Keep the original for PhotoSwipe and use a smaller derivative for the grid.
const albums = "src/content/gallery-images";
for (const file of await readdir(albums)) {
  if (!file.endsWith(".json")) continue;
  const filename = albums + "/" + file;
  const album = JSON.parse(await readFile(filename, "utf8"));
  album.thumbnails = {};
  for (const path of album.image) {
    if (!/^\/gallery-media\/[^/\\]+\.(jpe?g|webp|avif|png)$/i.test(path))
      throw new Error("Invalid gallery image in " + filename);
    // Allow the 9248 × 6936 gallery original while retaining a bounded decode.
    if (!images.has(path)) images.set(path, await optimize(path, 720, 8192 ** 2));
    const thumbnail = images.get(path).path;
    if (thumbnail !== path) album.thumbnails[path] = thumbnail;
  }
  await writeFile(filename, JSON.stringify(album, null, 2) + "\n");
}
console.log(
  images.size,
  "images checked,",
  saved,
  "bytes saved across unique image downloads",
);
