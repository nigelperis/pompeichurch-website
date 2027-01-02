# CMS Preview Validation Checklist

Run these checks on **`https://cms-preview.pompeichurch.in`** and compare behavior with **`https://pompeichurch.in`** where noted. Keep production unchanged. Record browser, viewport, route, result, and evidence for each check.

## How to run the checks

- Open the preview and production URLs in separate tabs or windows. Use the same browser and viewport for each pair. Do not publish test content or enable notifications during these checks.
- For a quick screen-size match, use browser developer tools’ device toolbar: set **390 × 844** for mobile and **1440 × 900** for desktop.
- For each item below, record **Pass / Needs fix**, the two routes, viewport, and a screenshot or short note. On page differences, check the same language and same content record on both sites.
- “Production” is a read-only visual/content reference here; do not edit or deploy it.

## 1. Pastoral commissions coordinator

- [ ] Open `/parish-pastoral-commissions/` and `/kok/parish-pastoral-commissions/`.
- [ ] Confirm the coordinator is **Mr. Dinesh Herald Coelho** in English and the correct Konkani-localized name in Konkani.
- [ ] Confirm the coordinator’s position and image are present and match production.
- [ ] Check the commission count, commission titles, convenor names, and nested subcommissions against the published Strapi-backed page.
- [ ] Record whether the CMS `member-4` reference resolves correctly; note any missing or mismatched nested fields.

**Quick check:** On each page, find the “Coordinator” heading/row. The English page should show Mr. Dinesh Herald Coelho, his coordinator position, and his image. The Konkani page should show the Konkani name if available. Compare the commissions and subcommission count/titles with production. If the coordinator is blank, names a different person, or has a missing image, mark **Needs fix** and note it; don’t change CMS content during the audit.

## 2. Homepage carousel

- [ ] Compare all five slides and their order with production on desktop and mobile.
- [ ] Verify each slide image loads, the intended title/alt text appears, and links behave correctly where configured.
- [ ] Test previous/next controls, pagination dots, swipe on mobile, and opening full-size images if supported.
- [ ] Record any crop, aspect-ratio, title, ordering, or interaction differences.

**Quick check:** Open `/` on both sites at mobile and desktop sizes. Use the carousel arrows/dots; on mobile, swipe across all slides. Count the slides and compare their order, images, crops, alt text, and any slide link. Mark **Pass** only if all five appear in the same order and work on both sizes.

## 3. Gallery stability and image weight

- [ ] Load `/gallery/` on mobile (390px wide) and desktop (1440px wide); measure CLS while images load, repeating each run at least three times.
- [ ] Confirm thumbnail aspect ratios reserve space before image load and tiles do not jump or overlap.
- [ ] Compare gallery transferred bytes with production at the same viewport and cache conditions.
- [ ] Open a tile in the lightbox; verify it displays the original full-size image and can be closed/navigated.
- [ ] Record each run’s CLS, transfer size, broken-image count, and screenshot/evidence.

**Quick check:** Open `/gallery/`, reload with cache disabled, and watch whether the tiles jump while images appear. Repeat three times at each viewport. To measure rather than eyeball CLS/bytes, use Lighthouse or Chrome DevTools Performance/Network for both hosts, with the same cache and throttling settings. Record the CLS and total transferred bytes for each run. Open a photo to verify the lightbox shows the full-size original; close it and test next/previous.

## 4. Obituary share URLs

- [ ] Open `/obituary/paul-lobo/` and `/kok/obituary/paul-lobo/` on CMS preview.
- [ ] Inspect each WhatsApp share target; confirm it contains the full absolute URL on `cms-preview.pompeichurch.in` with the correct language path and trailing slash.
- [ ] Compare the page canonical and `og:url` values with production expectations; preview pages should remain `noindex`.
- [ ] Verify the share URL does not use localhost, a relative path, or the production hostname when sharing from preview.

**Quick check:** Open each obituary route. Right-click the WhatsApp share icon and copy its link address (or inspect the link in DevTools). Decode the `text=` part: it should contain the complete CMS-preview URL, e.g. `https://cms-preview.pompeichurch.in/obituary/paul-lobo/` and `/kok/obituary/paul-lobo/` for Konkani. The page’s canonical/social URL may intentionally be production-canonical; record that separately. Confirm the HTML has `noindex,nofollow` on preview.

## Separate branch item

The obituary WhatsApp URL correction mentioned in earlier notes is currently an **uncommitted change on `feat/cloudflare-pages-static-migration`**, not the CMS integration branch. It will not appear on `cms-preview.pompeichurch.in` until it is separately reviewed, moved/applied to the CMS integration branch, tested, and deployed there. Don’t mark the obituary-share item passed on CMS preview until you inspect the actual link target above.

## Completion notes

- [ ] List passed checks and attach/record evidence.
- [ ] List mismatches with route, viewport, and expected versus actual behavior.
- [ ] Keep unresolved items on the CMS integration branch; do not deploy to production.
