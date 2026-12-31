# Pompei Church CMS migration

Work on `feat/pages-cms-integration` and [CMS preview](https://cms-preview.pompeichurch.in/). Keep production, its subscribers and the separate migration preview unchanged until cutover is approved.

Detailed reference in [CMS-PARITY.md](CMS-PARITY.md).

## Working on CMS preview

- Pages CMS editors for events, obituaries, achievements, upcoming events, Pompeichem Falkem, associations, wards and the homepage carousel. Events reference associations from the event editor.
- Build-time image optimisation and R2 magazine archive. Original uploads remain in Git. The 8 GB guard covers automated PDF copies only. Cloudflare storage alerts are enabled at 7 GB and 9 GB.
- First-publication emails and push notifications for the five publishing collections. One test inbox and one paired device. Event delivery verified in Gmail and Safari. An edit did not trigger another alert.
- Publication history currently uses the collection and filename. A renamed file can look like a new publication.
- Accepted difference — Save publishes directly. Keep existing unpublished Strapi drafts out of imports until reviewed.

## Notification controls and content safety

- [x] Implement one runtime Cloudflare setting, `NOTIFICATIONS_ENABLED`, for email and push. Keep the build-time preview isolation guard. Continue recording publications while disabled so turning it back on never sends a backlog.
- [x] Move recipient configuration into a Cloudflare secret, `NOTIFICATION_EMAILS`. Validate and deduplicate addresses. Keep preview restricted to the approved test inbox. Use the first configured address as To and additional addresses as BCC. Only add others when explicitly requested. Keep addresses out of this checklist.
- [x] Simulate disabled publishing, re-enabling, retries, deduplication and BCC with local SQLite and mocked providers.
- [ ] Verify the runtime switch and filename changes on preview with isolated content. Verify the other four collection templates with isolated recipients.
- [ ] Before bulk imports, suppress delivery and record historical items. Compare every collection against Strapi by slug and locale. The preview event archive is incomplete.
- [ ] Test a fresh Pages CMS PDF upload through R2 sync and verify the downloaded file.

## Environment ownership

- CMS preview Worker only — edit the encrypted settings under Workers & Pages → pompei-cms-preview → Settings → Variables and Secrets. Deploy the settings after editing. Set `NOTIFICATIONS_ENABLED` to `true` or `false`. Missing values disable delivery. Set `NOTIFICATION_EMAILS` to comma-separated addresses. Only the first receives private pairing instructions. Do not replace `CMS_TEST_CONFIG` when changing recipients.
- Keep preview VAPID, Resend and pairing credentials in the Worker secret. Preserve D1 and R2 bindings. Use separate credentials and data for production.
- GitHub Actions builds Astro. Keep public build settings, per-build hashes and deployment credentials there until build ownership changes. Never put secret keys in `PUBLIC_*`.
- Keep Strapi database, server, JWT, application and token secrets on the VPS while it runs. Before cutover inventory the live deployment settings separately from repository defaults.

## Remaining Strapi content

- [ ] Parish priest’s message, Pope’s intention, prayer for the year and contact information.
- [ ] Pastoral commissions, pastoral council, core committee, council image and finance committee.
- [x] Former vice presidents and secretaries (32 records) and religious vocations (72 records). All published fields and photos compared against Strapi on 31 December 2026.
- [ ] Finish importing collections that have an editor but only part of the published Strapi content. Counts on 31 December 2026 — parish priests and deacons 2 of 20, pastoral council 2 of 51, gallery albums 1 of 14, events 89 of 197, obituaries 39 of 40 (`paul-lobo` is missing).
- [ ] Review rich text and collaborator permissions before inviting editors. Check English and Mangalorean Konkani rendering.

## Before production cutover

- [ ] Audit remaining Strapi requests, media URLs, search, sitemaps, redirects and SEO. Check notification and content access without Strapi.
- [ ] Design multi-device subscriber storage and enrolment. Preview currently supports only one test browser. Preserve production VAPID keys and subscriptions during migration. Test unsubscribe, expired endpoints and retries.
- [ ] Back up content and subscriptions, seed production publication history, avoid duplicate senders and rehearse rollback. Obtain cutover approval before changing production.
- [ ] Keep n8n. Audit existing workflows and Strapi dependencies separately. Revisit free hosting later. Keep the existing VPS available until replacements are verified.
