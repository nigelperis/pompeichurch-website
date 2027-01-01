# Phase 4 Retest Checklist — CMS Preview

Compare **`https://cms-preview.pompeichurch.in`** against **`https://pompeichurch.in`** at matching mobile and desktop viewport sizes. Use the saved Phase 4 baseline as a reference. Do not deploy to production.

## Checks

- [x] **Gallery layout stability:** Measure layout shift while gallery images load on mobile and desktop. Confirm reserved thumbnail space prevents jumps and the lightbox still opens the full-size image.
- [x] **Gallery transfer size:** Compare total bytes transferred for the gallery page on mobile and desktop.
- [x] **Directory image alt text:** Check English and Konkani directory pages—especially religious vocations, priests and deacons, and finance committee—for meaningful alt text, with no missing, empty, or placeholder values.
- [x] **Preview indexing:** Confirm CMS preview pages, including magazine details, are marked `noindex`. Confirm production pages remain indexable.
- [x] **Magazine metadata:** Check English and Konkani magazine detail pages for canonical and social URLs. Confirm they point to the detail page and that the intended PDF redirect still works.
- [x] **Obituary sharing URLs:** Check English and Konkani obituary shares use absolute URLs for the correct host, including `cms-preview.pompeichurch.in` on preview.
- [x] **Event search ordering:** Search the same terms on both sites. Compare result order, especially results with equal relevance.
- [x] **Regression checks:** Check for broken images, horizontal overflow, browser errors, and working navigation in both languages.
- [x] **Record results:** For each check, record route, viewport, result, and any remaining mismatch.

## Retest results · CMS preview 50dff14

Tested in headless Chrome at 390 × 844 and 1440 × 900. Production comparisons use the saved 31 December 2026 baseline. No new production requests. The deployment passed.

| Check | Evidence |
| --- | --- |
| Gallery stability | Three fresh /gallery/ sessions per viewport each recorded 0.000 layout shift. /kok/gallery/ also measured zero at both widths. All 30 original images opened in the desktop viewer. |
| Transfer | Comparable first-view tests including a lightbox click went from 7.74 to 2.78 MB mobile and 7.72 to 2.59 MB desktop. |
| Portraits | /parish-priests-and-deacons/, /parish-finance-committee/ and /religious-vocations/ passed with 19, 7 and 72 labelled portraits in each locale. |
| Indexing | All 58 preview HTML responses had noindex in the header and markup. Sampled PDF returned noindex and 206. Production baseline HTML lacked noindex. All 584 sitemap URLs still match. |
| Magazine | /pompeichem-falkem/monti-feast-edition-2026/ and its Konkani version use the public detail URL for canonical and OG. Redirects target preview PDFs. All 35 PDF range signatures and sizes matched. |
| Obituary | /, /obituary/ and /obituary/paul-lobo/ and their Konkani equivalents had absolute preview WhatsApp targets. Detail OG used the public canonical URL. No messages sent. |
| Search | /events/ and /kok/events/ returned consistent top results across widths for Christmas, Christmas Nite - 2026 and ಕ್ರಿಸ್ಮಸ್. Repeated Christmas queries kept the same first four results. One catalogue fetch per session. Literal matches intentionally outrank the unrelated Thanksgiving Mass result seen in one production run. |
| UI and regression | Navbar lights visible at both widths. English-to-Konkani navigation passed. Across 20 preview page loads there were no observed broken images, horizontal overflow, unexpected Strapi requests or uncaught page errors. Median lab LCP changed from 1.58 to 1.47 seconds. Timings vary by run. |
