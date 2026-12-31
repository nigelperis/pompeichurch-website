# Phase 4 Retest Checklist — CMS Preview

Compare **`https://cms-preview.pompeichurch.in`** against **`https://pompeichurch.in`** at matching mobile and desktop viewport sizes. Use the saved Phase 4 baseline as a reference. Do not deploy to production.

## Checks

- [ ] **Gallery layout stability:** Measure layout shift while gallery images load on mobile and desktop. Confirm reserved thumbnail space prevents jumps and the lightbox still opens the full-size image.
- [ ] **Gallery transfer size:** Compare total bytes transferred for the gallery page on mobile and desktop.
- [ ] **Directory image alt text:** Check English and Konkani directory pages—especially religious vocations, priests and deacons, and finance committee—for meaningful alt text, with no missing, empty, or placeholder values.
- [ ] **Preview indexing:** Confirm CMS preview pages, including magazine details, are marked `noindex`. Confirm production pages remain indexable.
- [ ] **Magazine metadata:** Check English and Konkani magazine detail pages for canonical and social URLs. Confirm they point to the detail page and that the intended PDF redirect still works.
- [ ] **Obituary sharing URLs:** Check English and Konkani obituary shares use absolute URLs for the correct host, including `cms-preview.pompeichurch.in` on preview.
- [ ] **Event search ordering:** Search the same terms on both sites. Compare result order, especially results with equal relevance.
- [ ] **Regression checks:** Check for broken images, horizontal overflow, browser errors, and working navigation in both languages.
- [ ] **Record results:** For each check, record route, viewport, result, and any remaining mismatch.

## Known follow-ups to verify

- The last comparison found an obituary WhatsApp share URL rendered as a relative path; verify the absolute-URL correction on the CMS preview before considering that item complete.
- A previous single browser pass showed gallery layout shift on the CMS preview. Re-measure it across repeat runs before treating the issue as resolved.
