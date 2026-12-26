import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Workers pass through SSR images. Prepare local photos once before Vite
// fingerprints them so both the preload and the rendered image use one asset.
export async function prepareHomepageImages() {
  const source = new URL("../src/assets/landing-page/", import.meta.url);
  const output = new URL("optimized/", source);
  await mkdir(output, { recursive: true });
  const images = [
    ["church-improved.png", "desktop.webp", 1200, 83],
    ["church-hero.webp", "mobile.webp", 960, 80],
    ["mary-grotto.webp", "grotto.webp", 1280, 74],
    ["mass-timings.jpg", "mass.webp", 1280, 74],
  ];
  await Promise.all(
    images.map(([input, name, width, quality]) =>
      sharp(fileURLToPath(new URL(input, source)))
        .resize({ width, withoutEnlargement: true })
        .webp({ quality })
        .toFile(fileURLToPath(new URL(name, output))),
    ),
  );
}
