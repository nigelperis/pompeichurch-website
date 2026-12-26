import { prepareHomepageImages } from "./scripts/homepage-images.mjs";
import partytown from "@astrojs/partytown";
import node from "@astrojs/node";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import icon from "astro-icon";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import svgr from "vite-plugin-svgr";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const useNode = process.env.ASTRO_TARGET === "node";
export default defineConfig({
  output: "server",
  cache: useNode ? undefined : { provider: cacheCloudflare() },
  routeRules: useNode
    ? undefined
    : {
        "/": { maxAge: 300, swr: 900, tags: ["homepage"] },
        "/kok": { maxAge: 300, swr: 900, tags: ["homepage"] },
        "/events": { maxAge: 300, swr: 900, tags: ["events"] },
        "/kok/events": { maxAge: 300, swr: 900, tags: ["events"] },
        "/obituary": { maxAge: 300, swr: 900, tags: ["obituaries"] },
        "/kok/obituary": { maxAge: 300, swr: 900, tags: ["obituaries"] },
        "/parishioners-achievements": {
          maxAge: 300,
          swr: 900,
          tags: ["achievements"],
        },
        "/kok/parishioners-achievements": {
          maxAge: 300,
          swr: 900,
          tags: ["achievements"],
        },
        "/pompeichem-falkem": {
          maxAge: 300,
          swr: 900,
          tags: ["magazines"],
        },
        "/kok/pompeichem-falkem": {
          maxAge: 300,
          swr: 900,
          tags: ["magazines"],
        },
      },
  adapter: useNode
    ? node({ mode: "standalone" })
    : cloudflare({
        imageService: {
          build: "compile",
          runtime: "passthrough",
        },
        prerenderEnvironment: "node",
      }),
  prefetch: true,
  compressHTML: true,
  site: "https://pompeichurch.in",
  trailingSlash: "always",
  integrations: [
    {
      name: "homepage-images",
      hooks: { "astro:config:setup": prepareHomepageImages },
    },
    icon({
      iconDir: "src/assets/icons",
    }),
    react(),
    partytown({
      config: {
        forward: ["dataLayer.push"],
      },
    }),
  ],
  i18n: {
    locales: ["en", "kok"],
    defaultLocale: "en",
    routing: {
      redirectToDefaultLocale: false,
    },
  },
  image: {
    domains: ["astro.build", "strapi.pompeichurch.in"],
  },
  devToolbar: {
    enabled: false,
  },
  vite: {
    plugins: [tailwindcss(), svgr()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    ssr: {
      noExternal: ["aos"],
    },
    build: {
      minify: "terser",
      rollupOptions: {},
      cssCodeSplit: true,
      terserOptions: {
        compress: {
          drop_console: false,
          drop_debugger: true,
          ie8: false,
        },
      },
    },
  },
});
