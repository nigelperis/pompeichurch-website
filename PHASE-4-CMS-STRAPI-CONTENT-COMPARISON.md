# CMS Preview vs Production Strapi: Content and Field Comparison

Read-only comparison of checked-in CMS preview content under `astro-frontend/src/content`, the local Strapi content-type schemas, and public production Strapi API responses. No content was changed. No credentials, private environment values, or draft records were accessed.

## Summary

- Published record counts match for the main migrated collections: events 197, obituaries 40, achievements 23, associations 11, wards 10, religious vocations 72, former office-bearers 32, clergy 20, finance committee 7, pastoral council 51, pastoral core committee 4, commissions 1, gallery albums 14, and magazines 35.
- CMS file identities match Strapi slugs for all 197 events, all 40 obituaries, and all 23 achievements. The comparison uses the event/obituary/achievement file stem as the CMS identity, not a `slug` property inside each JSON file.
- Ward names, vocation English names, office-bearer names, clergy names, and the numbered committee lists were compared using the appropriate stable fields; no record-set differences were found in those samples.
- Core content fields inspected in the CMS snapshots are populated. CMS media is intentionally represented by local optimized assets or R2/archive paths rather than Strapi upload URLs.

## Confirmed differences and follow-ups

1. **Homepage carousel representation differs, content count does not.** Strapi has one carousel record containing five slides; Pages CMS has five slide records. The site flattens both shapes into the same five-slide carousel. Verify slide order and images visually, but the one-versus-five record count alone is expected.
2. **Upcoming-event collection is empty on both sides.** Public Strapi returned zero upcoming-event records for dates from 31 Dec 2026 onward; the CMS collection also has zero records. This is not a migration omission at the time checked.
3. **Coordinator reference is transformed.** Strapi stores a relation to a core-committee record; Pages CMS stores the reference as `member-4`. The preview resolver currently looks up a member by `documentId`, while the local filename/reference appears to use a content ID. Verify that the coordinator resolves to Dinesh Coelho in both locales; this is a possible relation-key mismatch.
4. **Rich-text empties and historical exceptions need per-record handling.** At least one published Strapi event has empty description blocks; the migration notes also identify Confraternity Sunday 2024 as having empty article bodies in Strapi, so its CMS summary treatment is an intentional exception. Do not treat all blank descriptions as errors without matching the specific record.
5. **Localized Strapi models are flattened into bilingual CMS fields.** Associations, clergy, finance, council, commissions, contact, and priest-message records use locale variants or localized fields in Strapi, while CMS combines English and Konkani. Counts were checked, but a complete field-by-field and translation comparison still needs a reliable paired-locale export for every localized record.
6. **Media mapping is structurally different.** CMS uses optimized local media and hashes/archive paths for PDFs. The broad model comparison confirms media counts for gallery (87 files), carousel (5 slides), vocations (72), clergy (19, with the same Strapi record lacking an image), and finance (7). Per-file visual equivalence, image alt text, dimensions, and magazine PDF checksums should still be checked as part of the media audit.
7. **Magazine slug exception.** The 2019 Christmas issue has no Strapi slug. CMS gives it the filename-derived slug `christmas-edition-2019`, consistent with the migration note. Other magazine slugs are expected to match their CMS filenames; do not count the slugless 2019 issue as a missing record.

## Scope limitations

- Only published, publicly readable Strapi API data was checked. Draft-only records and private/admin settings were not included.
- Some fields are omitted by Strapi unless populated; for relation/media checks, explicit populate queries were used where available.
- This was not a full byte-for-byte comparison of every text/media field across all 21 collections. The report distinguishes count/key parity from complete field parity. A broad first-pass script used incorrect identity fields for some localized models and was discarded; no “extra 98 events” conclusion is supported.
- The CMS collection `upcoming-events` is empty locally. The API query for future records was empty as well; future event publishing should be verified when records exist.

## Suggested next validation

- Verify commission coordinator resolution on the actual CMS preview in English and Konkani.
- Compare all five carousel images and their order visually.
- Compare full text, localized variants, image identity/alt text, and PDFs for every record, using stable slugs/document IDs and explicit field mappings.
- Recheck upcoming-event publishing after the next future event is created.
