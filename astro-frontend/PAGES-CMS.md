# Local Pages CMS event trial

From `astro-frontend`, use the Node version in `.nvmrc`, install with
`bun install --frozen-lockfile`, then run `bun run dev:events --port 4382`.
Set `PUBLIC_STRAPI_URL` in your local environment for the shared navbar and
other sections. The demo uses Node locally. To check the Worker build use
`PUBLIC_ENVIRONMENT=preview PUBLIC_PAGES_EVENTS=true CLOUDFLARE_PREVIEW_BUILD=true bun run build`.

## Try an edit

1. Open both `/events/christmas-nite-2026/` and `/kok/events/christmas-nite-2026/`.
2. Change the English or Konkani title in `src/content/events/christmas-nite-2026.json` and save. Refresh both tabs to check the result.
3. Keep the filename unchanged to preserve the URL. Both articles use Markdown. Cover paths start with `/event-media/` and refer to files in `public/event-media/`. Update the dimensions when replacing a cover.
4. Run `node tests/pages-events.mjs` while the demo is running to check the sample.

The root `.pages.yml` describes the editor. Hosted Pages CMS cannot see local changes.
The sample replaces the archive only when `PUBLIC_PAGES_EVENTS=true`. Leave this
unset on normal deployments. The ten December–November 2026 events are a snapshot,
with original publication metadata where available. New entries use the event date
when timestamps are absent. The sample does not sync updates or send notifications.
