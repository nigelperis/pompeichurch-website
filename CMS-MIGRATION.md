# Pompei Church CMS migration

Work on `feat/pages-cms-integration` and [CMS preview](https://cms-preview.pompeichurch.in/). Keep production, its subscribers and the separate migration preview unchanged until cutover is approved.

Detailed reference in [CMS-PARITY.md](CMS-PARITY.md).

## Working on CMS preview

- Pages CMS editors for events, obituaries, achievements, upcoming events, Pompeichem Falkem, associations, wards and the homepage carousel. Events reference associations from the event editor.
- Build-time image optimisation and R2 magazine archive. Original uploads remain in Git. The 8 GB guard covers automated PDF copies only. Cloudflare storage alerts are enabled at 7 GB and 9 GB.
- First-publication emails and push notifications for the five publishing collections. One test inbox and multiple independently opted-in preview browsers. Event delivery verified in Gmail and Safari. An edit did not trigger another alert.
- Publication history currently uses the collection and filename. A renamed file can look like a new publication.
- Accepted difference — Save publishes directly. Keep existing unpublished Strapi drafts out of imports until reviewed.

## Notification controls and content safety

- [x] Implement one runtime Cloudflare setting, `NOTIFICATIONS_ENABLED`, for email and push. Keep the build-time preview isolation guard. Continue recording publications while disabled so turning it back on never sends a backlog.
- [x] Move recipient configuration into a Cloudflare secret, `NOTIFICATION_EMAILS`. Validate and deduplicate addresses. Keep preview restricted to the approved test inbox. Use the first configured address as To and additional addresses as BCC. Only add others when explicitly requested. Keep addresses out of this checklist.
- [x] Simulate disabled publishing, re-enabling, retries, deduplication and BCC with local SQLite and mocked providers.
- [x] Verify the runtime switch and filename changes on preview with isolated content. Verify the other four collection templates with isolated recipients.
- [x] Suppress delivery and record historical items for the bulk import. The event archive matches all 197 published Strapi slugs. The 109 imported events and obituaries were recorded before deployment.
- [x] Test a fresh Pages CMS PDF upload through R2 sync and verify the downloaded file.

## Environment ownership

- CMS preview Worker only — edit the encrypted settings under Workers & Pages → pompei-cms-preview → Settings → Variables and Secrets. Deploy the settings after editing. Set `NOTIFICATIONS_ENABLED` to `true` or `false`. Missing values disable delivery. Set `NOTIFICATION_EMAILS` to comma-separated addresses. Only the first receives private pairing instructions. Do not replace `CMS_TEST_CONFIG` when changing recipients.
- Keep preview VAPID, Resend and pairing credentials in the Worker secret. Preserve D1 and R2 bindings. Use separate credentials and data for production.
- GitHub Actions builds Astro. Keep public build settings, per-build hashes and deployment credentials there until build ownership changes. Never put secret keys in `PUBLIC_*`.
- Keep Strapi database, server, JWT, application and token secrets on the VPS while it runs. Before cutover inventory the live deployment settings separately from repository defaults.

## Remaining Strapi content

- [x] Parish priest’s message, Pope’s intention, prayer for the year and contact information. Compared published text and links with Strapi and checked the homepage, Prayer Corner and contact page in both languages on CMS preview. Strapi supplied January–December 2025 only for the Pope’s intentions. The display matches by calendar month.
- [x] All 12 monthly intentions match the published 2025 set. The parish did not publish a 2026 update. No migration gap.
- [x] Check saving edits in the four Pages CMS forms.
- [x] Editor coverage for all 21 website content types. Push subscriptions are separate.
- [x] Compare published bilingual fields for commissions, pastoral council, core and finance committees against saved exports. Check coordinator linkage, convenors and subcommissions. Restored council details, core committee names and the Christmas 2026 event title in `491b435`.
- [ ] Verify the empty council image against a current export. Reconcile changes since the snapshots, including new or renamed entries and any replaced images. Check original versus optimised images visually.
- [x] Check saved event and obituary slugs, article text after Markdown conversion, event relations, achievements, magazine metadata and archives, association officers and ward fields. Christmas 2019 uses a generated magazine slug because the export had none. Welcome to Deacon Vikas has a stray leading quote removed from a Facebook URL.
- [x] Check local image metadata for 539 referenced files and PDF headers and lengths for 35 issues on CMS preview. All local PDF digests match the catalogue using the full Monti 2026 original.
- [x] Former vice presidents and secretaries (32 records) and religious vocations (72 records). All published fields and photos compared against Strapi on 31 December 2026.
- [x] Imported 189 missing records into the CMS preview branch. Totals against the Strapi snapshot are 20 clergy, 51 council members, 14 gallery albums with 87 photos, 197 events and 40 obituaries. Confraternity Sunday 2024 uses the published summaries because both article bodies were empty.
- [ ] Review rich text and collaborator permissions before inviting editors. Check English and Mangalorean Konkani rendering.

## Before production cutover

- [x] Build the CMS Cloudflare Worker with an empty Strapi URL. Run tests/pages-{directory,events,obituaries,parish,independent}.mjs against the local preview. Verified 38 routes, references across 538 records and both languages for 590 event, obituary, achievement and magazine detail pages.
- [ ] Check browser interactions and network requests, old media URLs, redirects and SEO against production before cutover. Retain legacy Strapi fallbacks outside CMS preview. Production subscriber migration is separate.
- [x] Implement multiple CMS preview subscriptions with the existing homepage prompt and a footer link to [notification settings](https://cms-preview.pompeichurch.in/cms-notifications/). Private test invitations only target the selected device. Apply `cms-preview-notifications.sql` before `cms-preview-subscribers.sql` on a fresh preview database. Use `preview_subscribers` and `preview_outbox` for current counts.
- [x] Simulate 78 devices locally with mocked providers. Check batching, duplicate enrolment, failed device retries, 410 cleanup, unsubscribe while disabled, reapplying the migration and preservation of the paired preview browser.
- [x] Hosted preview 493db6f passed synthetic opt-in, duplicate, status, removal and cross-origin rejection. Checked both homepage prompts and the settings link. One original subscriber, seven delivery records and nine attempts remained with zero pending. No real messages sent in this check.
- [x] Back up the Strapi push table read-only. Encrypted snapshot on this Mac under ~/Library/Application Support/Pompei Church/Backups. The AES-GCM combined file uses a 256-bit key in login Keychain under Pompei Church subscription backup with the filename stem as account. Preserve both the file and Keychain. Decryption and exact exported bytes verified. The snapshot contains 156 rows, 78 unique endpoints and no conflicting key pairs. Do not place these subscriptions or production signing credentials in preview.
- [ ] Before cutover refresh the snapshot and reconcile subscriptions added, changed or removed since export. In a separate production database import one subscription per endpoint, using the published row after confirming matching draft keys. Map endpoint and keys.auth and keys.p256dh, verify the counts with sending disabled, preserve the live origin, service worker scope and original VAPID pair, then switch senders once. Never replay the archive. Validate delivery with an approved real device first.
- [ ] Back up content and subscriptions, seed production publication history, avoid duplicate senders and rehearse rollback. Obtain cutover approval before changing production.
- [ ] Keep n8n. Audit existing workflows and Strapi dependencies separately. Revisit free hosting later. Keep the existing VPS available until replacements are verified.

## Phase 4 comparison · 31 December 2026

- [x] Compared 58 bilingual HTML routes, sitemap inventory (584 matching URLs), a redirect and a 404. Tested ten views at two widths on each host, including language switching, event search and filtering, obituary details and gallery zoom. Median first response 842 ms production and 552 ms preview. Median lab LCP 2.07 s and 1.58 s respectively. One network and one Chrome load per viewport and route.
- [x] Restore alt attributes on clergy, finance and vocation photos. Stabilise gallery layout at both breakpoints. Confirm decorative lights setting and review event search ordering.
- [x] Add preview-only noindex coverage for magazine detail pages and check PDF headers. Review PDF canonical targets and obituary og:url. Verified on `50dff14` in PHASE-4-RETEST-CHECKLIST.md.
- [x] Corrected 11 association lastmod values and checked legacy media redirects and analytics on CMS preview.
- [ ] Verify indexing and analytics in the release configuration and route the old media hostname before retiring Strapi.

## CMS preview tests · 1 January 2027

- [x] Pages CMS saved the parish message, contact, annual prayer and January intention. Verified all four edits on preview. Commit `6d041a2` restored the exact originals and removed the temporary event. Verified the removed route returned 404.
- [x] With notifications off, one publication was recorded with no delivery. Turning notifications back on and deploying again did not replay it. Removed the test ledger entry. The switch is on, with one preview subscriber, seven original deliveries and nine attempts.
- [x] Checked 38 routes and references in 538 records. Compared saved bilingual singletons, monthly intentions and imported records with local exports. Verified all 539 referenced image paths exist. Compared sample originals and optimized copies visually. Neither saved council page showed a group image.
- [x] Preview build `34714d2` returned 302 for all 88 distinct upload paths sampled from saved HTML. All 69 distinct targets returned 200 with matching media types. Unknown upload returned 404. These checks cover the preview hostname only.
- [x] All 584 sitemap URLs and timestamps match the saved baseline. Checked 58 bilingual pages for noindex, absent Google Analytics and Clarity loaders, and no Strapi references. Local bilingual Markdown tests passed.
- [x] Reviewed Pages CMS access. One pending invitation, no custom roles, and the Roles UI shows Pro. No access changes. Assign only the necessary branch and content permissions when available.
- [ ] Verify effective permissions using a non-admin editor account before onboarding. Reconcile a fresh export at cutover, including council media and recently replaced files. Verify legacy hostname routing separately.

## Backup and restore

- GitHub Actions creates a weekly CMS preview backup for `feat/pages-cms-integration`.
- Each backup contains a verified D1 SQL export, a Git bundle and SHA-256 checksums.
- Backups are retained as GitHub Actions artifacts for 90 days.
- GitHub artifacts do not replace Google Drive. The existing `scripts/cms-backup/vault.mjs` keeps an encrypted second copy on the configured `church:` Google Drive remote.
- R2 media remains protected in `pompei-cms-preview-media`; enable Cloudflare R2 object versioning or a bucket retention policy as the source backup, and keep the Git bundle for original repository media.
- A backup does not contain VAPID private keys, Resend credentials or Cloudflare tokens.
- Restore the Git bundle and D1 SQL export only on a separate preview database. Never restore subscriber data to production without the cutover checklist.
