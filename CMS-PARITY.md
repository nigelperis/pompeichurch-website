# Website and Strapi parity audit

Baseline from the local origin/master snapshot `91f8c48c7b8728a040944f7d8466aa5a2b991f42`. Reconcile this with the deployed version, live content and admin settings before signing off. This inventory records expected behaviour. An unchecked box means the comparison is still open.

## Verification rules

- [ ] Compare published and draft counts, slugs, locale pairs, field values, relations, ordering and media against a read-only Strapi export. Record missing, changed, duplicated and orphaned records. Protect private data and credentials.
- [ ] For each model test create, edit, validation, preview, direct publishing, delete, restore and permissions wherever available today. Compare admin labels, defaults, sorting, search, filters, pagination and media selection. Check actual Strapi admin customisations separately.
- [ ] Compare both languages on desktop and mobile against production using screenshots and interaction tests. Include navigation, language switching, layout, typography, carousels, video, PDF downloads, forms, sharing, seasonal effects, search, filters, deep links, previous and next controls and empty states.
- [ ] Compare API consumers, redirects, status codes, metadata, social previews, canonicals, hreflang, structured data, robots, sitemaps, performance, caching and analytics. Keep preview noindex and test-only delivery.
- [ ] Verify publication side effects for all five notification types, subscription lifecycle, delivery failures, email recipients and templates, service workers, scheduled tasks, webhooks, backups and n8n.
- [ ] For each difference record evidence, impact and resolution. Get explicit acceptance of any remaining difference before retiring Strapi.

## Accepted difference

- Pages CMS publishes on Save. Separate draft and publish controls are unnecessary. Preserve existing Strapi drafts separately during migration.

## Known differences to resolve

- Localised Strapi records versus combined bilingual forms, rich text blocks versus Markdown, editable UIDs versus filename slugs, and the association inverse event field. Verify the actual editor experience.
- CMS preview has one device and one email recipient. Production needs the full private recipient list, subscription migration and accurate publisher attribution. Git commit authors can be bot accounts.
- Git uploads, WebP derivatives and R2 PDFs use different paths. Check old URLs, file replacements, media limits, deletion and access.

## Strapi inventory

### association

[Source schema](strapi-backend/src/api/association/content-types/association/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `name` — string, required, localised
- [ ] `slug` — uid, required
- [ ] `shortDescription` — text, localised
- [ ] `description` — blocks, required, localised
- [ ] `groupImage` — media
- [ ] `logo` — media
- [ ] `socialLinks` — component, shared.social-link, repeatable
- [ ] `officeBearers` — component, associations.office-bearer, repeatable, localised
- [ ] `events` — relation, oneToMany, api::event.event

### contact

[Source schema](strapi-backend/src/api/contact/content-types/contact/schema.json)

singleType · Draft and publish on · Localisation on

- [ ] `secretaryName` — string, localised
- [ ] `email` — email
- [ ] `contactNumber` — string

### event

[Source schema](strapi-backend/src/api/event/content-types/event/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `englishTitle` — string, required, unique
- [ ] `konkaniTitle` — string, required
- [ ] `eventImage` — media
- [ ] `shortDescriptionEn` — string
- [ ] `shortDescriptionKok` — string
- [ ] `descriptionEn` — blocks
- [ ] `descriptionKok` — blocks
- [ ] `facebookLink` — string
- [ ] `instagramLink` — string
- [ ] `eventDate` — date, required
- [ ] `slug` — uid, required
- [ ] `association` — relation, manyToOne, api::association.association
- [ ] `pastoralCommissions` — enumeration

### ex-vice-president-and-secretary

[Source schema](strapi-backend/src/api/ex-vice-president-and-secretary/content-types/ex-vice-president-and-secretary/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `image` — media
- [ ] `nameEn` — string, required
- [ ] `nameKok` — string, required
- [ ] `role` — enumeration, required
- [ ] `terms` — component, shared.terms, repeatable

### gallery-image

[Source schema](strapi-backend/src/api/gallery-image/content-types/gallery-image/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `title` — string
- [ ] `image` — media, required, multiple

### landing-page-carousel

[Source schema](strapi-backend/src/api/landing-page-carousel/content-types/landing-page-carousel/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `carouselImage` — media, multiple

### obituary

[Source schema](strapi-backend/src/api/obituary/content-types/obituary/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `konkaniName` — string
- [ ] `age` — integer
- [ ] `dateOfDeath` — date
- [ ] `image` — media
- [ ] `englishName` — string
- [ ] `slug` — uid, required
- [ ] `relationType` — enumeration
- [ ] `relationNameEn` — string
- [ ] `ward` — enumeration
- [ ] `relationNameKok` — string
- [ ] `youtubeLink` — string
- [ ] `funeralDetailsUpdatedOn` — date
- [ ] `homeTime` — time
- [ ] `massTime` — time
- [ ] `funeralDate` — date
- [ ] `startsFromChurch` — boolean

### parish-finance-committee

[Source schema](strapi-backend/src/api/parish-finance-committee/content-types/parish-finance-committee/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `name` — string, required, localised
- [ ] `sNo` — integer, required, unique, localised
- [ ] `image` — media, localised
- [ ] `position` — string, required, localised

### parish-pastoral-commission

[Source schema](strapi-backend/src/api/parish-pastoral-commission/content-types/parish-pastoral-commission/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `pastoralCommissionsTitle` — string, required
- [ ] `totalCommissions` — integer, required
- [ ] `commissions` — component, shared.commission-block, required, repeatable, localised
- [ ] `coordinatorName` — relation, oneToOne, api::parish-pastoral-council-core-committee.parish-pastoral-council-core-committee

### parish-pastoral-council-core-committee

[Source schema](strapi-backend/src/api/parish-pastoral-council-core-committee/content-types/parish-pastoral-council-core-committee/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `image` — media, localised
- [ ] `name` — string, required, localised
- [ ] `sNo` — integer, required, unique, localised
- [ ] `position` — string, required, localised
- [ ] `positionRelation` — relation, oneToOne, api::parish-pastoral-commission.parish-pastoral-commission

### parish-pastoral-council-image

[Source schema](strapi-backend/src/api/parish-pastoral-council-image/content-types/parish-pastoral-council-image/schema.json)

singleType · Draft and publish on · Localisation off

- [ ] `pastoralCouncilImage` — media

### parish-pastoral-council

[Source schema](strapi-backend/src/api/parish-pastoral-council/content-types/parish-pastoral-council/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `name` — string, required, localised
- [ ] `association` — string, required, localised
- [ ] `position` — string, required, localised
- [ ] `sNo` — integer, required, unique, localised

### parish-priest-and-deacon

[Source schema](strapi-backend/src/api/parish-priest-and-deacon/content-types/parish-priest-and-deacon/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `image` — media, localised
- [ ] `name` — string, required, localised
- [ ] `sNo` — integer, required, unique, localised
- [ ] `servicePeriod` — string, required, localised
- [ ] `role` — enumeration, required, localised

### parish-priest-message

[Source schema](strapi-backend/src/api/parish-priest-message/content-types/parish-priest-message/schema.json)

singleType · Draft and publish on · Localisation on

- [ ] `parishPriestImage` — media, localised
- [ ] `parishPriestName` — string, localised
- [ ] `message` — text, localised

### parishioners-achievement

[Source schema](strapi-backend/src/api/parishioners-achievement/content-types/parishioners-achievement/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `englishName` — string, required
- [ ] `konkaniName` — string, required
- [ ] `enAchievement` — string, required
- [ ] `kokAchievement` — string, required
- [ ] `achieverImage` — media
- [ ] `enDescription` — blocks, required
- [ ] `kokDescription` — blocks, required
- [ ] `slug` — uid, required

### pompeichem-falkem

[Source schema](strapi-backend/src/api/pompeichem-falkem/content-types/pompeichem-falkem/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `magazineTitle` — enumeration
- [ ] `coverImage` — media, required
- [ ] `dateOfPublish` — date, required
- [ ] `pdfFile` — media, required
- [ ] `specialEditionTitle` — string
- [ ] `specialEditionTitleKok` — string
- [ ] `slug` — uid, required

### popes-intention

[Source schema](strapi-backend/src/api/popes-intention/content-types/popes-intention/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `month` — date, localised
- [ ] `monthlyIntention` — blocks, localised

### prayer-for-the-year

[Source schema](strapi-backend/src/api/prayer-for-the-year/content-types/prayer-for-the-year/schema.json)

singleType · Draft and publish on · Localisation off

- [ ] `kokTitle` — string, required
- [ ] `enTitle` — string, required
- [ ] `kokLogo` — media
- [ ] `enLogo` — media
- [ ] `kokPrayer` — blocks
- [ ] `enPrayer` — blocks
- [ ] `additionalMedia` — media, multiple
- [ ] `youtubeLink` — string
- [ ] `moreInfoLink` — string

### push-notification

[Source schema](strapi-backend/src/api/push-notification/content-types/push-notification/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `endpoint` — text
- [ ] `p256dh` — text
- [ ] `auth` — text

### religious-vocation

[Source schema](strapi-backend/src/api/religious-vocation/content-types/religious-vocation/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `englishName` — string, required
- [ ] `konkaniName` — string, required
- [ ] `role` — enumeration
- [ ] `image` — media
- [ ] `ward` — enumeration, required
- [ ] `englishCongregationName` — string
- [ ] `konkaniCongregationName` — string
- [ ] `englishParentsName` — string
- [ ] `konkaniParentsName` — string
- [ ] `dateOfBirth` — date
- [ ] `dateOfDeath` — date

### upcoming-event

[Source schema](strapi-backend/src/api/upcoming-event/content-types/upcoming-event/schema.json)

collectionType · Draft and publish on · Localisation off

- [ ] `eventDate` — date, required
- [ ] `eventImage` — media, required

### ward

[Source schema](strapi-backend/src/api/ward/content-types/ward/schema.json)

collectionType · Draft and publish on · Localisation on

- [ ] `wardName` — enumeration
- [ ] `wardLeader` — string, localised
- [ ] `wardLeaderImage` — media
- [ ] `wardRepresentative1` — string, localised
- [ ] `wardRepresentative2` — string, localised
- [ ] `wardLeaderSex` — enumeration
- [ ] `familyCount` — integer

### Component associations/office-bearer

[Source schema](strapi-backend/src/components/associations/office-bearer.json)

- [ ] `roleTitle` — string, required, localised
- [ ] `personName` — string, required, localised
- [ ] `gender` — enumeration
- [ ] `order` — integer

### Component shared/commission-block

[Source schema](strapi-backend/src/components/shared/commission-block.json)

- [ ] `commissionTitle` — string, required
- [ ] `convenorName` — string, required
- [ ] `convenorSex` — enumeration, required
- [ ] `convenorImage` — media
- [ ] `subCommissions` — component, shared.commission, required, repeatable

### Component shared/commission

[Source schema](strapi-backend/src/components/shared/commission.json)

- [ ] `title` — string
- [ ] `secretary` — string

### Component shared/social-link

[Source schema](strapi-backend/src/components/shared/social-link.json)

- [ ] `platform` — enumeration, required
- [ ] `label` — string, localised
- [ ] `url` — string, required

### Component shared/terms

[Source schema](strapi-backend/src/components/shared/terms.json)

- [ ] `termNo` — integer, required
- [ ] `startDate` — date, required
- [ ] `endDate` — date

## Website route files

Check all generated URLs for dynamic routes, including old bookmarks. Compare intentional API replacements by behaviour.

- [ ] `404.astro`
- [ ] `api/events/find-page.ts`
- [ ] `associations/[...slug].astro`
- [ ] `associations/[slug]/events.astro`
- [ ] `centenary-hall.astro`
- [ ] `contact.astro`
- [ ] `convents.astro`
- [ ] `events.astro`
- [ ] `events/[...slug].astro`
- [ ] `ex-vp-secretaries.astro`
- [ ] `gallery.astro`
- [ ] `index.astro`
- [ ] `institutions.astro`
- [ ] `kok/associations/[...slug].astro`
- [ ] `kok/associations/[slug]/events.astro`
- [ ] `kok/centenary-hall.astro`
- [ ] `kok/contact.astro`
- [ ] `kok/convents.astro`
- [ ] `kok/events.astro`
- [ ] `kok/events/[...slug].astro`
- [ ] `kok/ex-vp-secretaries.astro`
- [ ] `kok/gallery.astro`
- [ ] `kok/index.astro`
- [ ] `kok/institutions.astro`
- [ ] `kok/obituary.astro`
- [ ] `kok/obituary/[slug].astro`
- [ ] `kok/obituary/ward/[ward].astro`
- [ ] `kok/parish-finance-committee.astro`
- [ ] `kok/parish-history.astro`
- [ ] `kok/parish-pastoral-commissions.astro`
- [ ] `kok/parish-pastoral-commissions/events.astro`
- [ ] `kok/parish-pastoral-council.astro`
- [ ] `kok/parish-priests-and-deacons.astro`
- [ ] `kok/parishioners-achievements.astro`
- [ ] `kok/parishioners-achievements/[...slug].astro`
- [ ] `kok/patron-of-our-parish.astro`
- [ ] `kok/pompei-sabha-bhavan.astro`
- [ ] `kok/pompeichem-falkem.astro`
- [ ] `kok/pompeichem-falkem/[slug].astro`
- [ ] `kok/prayer-corner.astro`
- [ ] `kok/religious-vocations.astro`
- [ ] `kok/wards.astro`
- [ ] `obituary.astro`
- [ ] `obituary/[slug].astro`
- [ ] `obituary/ward/[ward].astro`
- [ ] `parish-finance-committee.astro`
- [ ] `parish-history.astro`
- [ ] `parish-pastoral-commissions.astro`
- [ ] `parish-pastoral-commissions/events.astro`
- [ ] `parish-pastoral-council.astro`
- [ ] `parish-priests-and-deacons.astro`
- [ ] `parishioners-achievements.astro`
- [ ] `parishioners-achievements/[...slug].astro`
- [ ] `patron-of-our-parish.astro`
- [ ] `pompei-sabha-bhavan.astro`
- [ ] `pompeichem-falkem.astro`
- [ ] `pompeichem-falkem/[slug].astro`
- [ ] `prayer-corner.astro`
- [ ] `religious-vocations.astro`
- [ ] `robots.txt.ts`
- [ ] `sitemap-events.xml.ts`
- [ ] `sitemap-index.xml.ts`
- [ ] `sitemap-obituaries.xml.ts`
- [ ] `sitemap.xml.ts`
- [ ] `wards.astro`
