import { readdirSync } from "node:fs";
import commissions from "./data/event-commissions.json";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { RelationType } from "./enums/obituary";
import { ExOfficeBearersRole } from "./enums/ex-office-bearers-role";
import { ReligiousVocationRole } from "./enums/religious-vocation-role";
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const link = z
  .string()
  .regex(/^https?:\/\//)
  .nullish();
const text = z.string().trim().min(1);
const events = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/events" }),
  schema: z.object({
    eventDate: z.iso.date(),
    cover: z.string().regex(/^\/event-media\/[^/]+\.(jpe?g|png|webp|avif)$/i),
    coverWidth: z.number().positive().optional(),
    coverHeight: z.number().positive().optional(),
    englishTitle: text,
    konkaniTitle: text,
    shortDescriptionEn: z.string().nullish(),
    shortDescriptionKok: z.string().nullish(),
    bodyEn: text,
    bodyKok: text,
    associationSlug: z
      .enum(
        readdirSync("src/content/associations")
          .filter((f) => f.endsWith(".json"))
          .map((f) => f.slice(0, -5)),
      )
      .nullish(),
    pastoralCommissions: z.enum(commissions.map((c) => c.id)).nullish(),
    facebookLink: link,
    instagramLink: link,
    createdAt: z.iso.datetime().nullish(),
    updatedAt: z.iso.datetime().nullish(),
  }),
});
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
  .nullish();
const obituaries = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/obituaries" }),
  schema: z.object({
    englishName: text,
    konkaniName: text,
    portrait: z
      .string()
      .regex(/^\/obituary-media\/[^/]+\.(jpe?g|png|webp|avif)$/i)
      .nullish(),
    portraitWidth: z.number().positive().optional(),
    portraitHeight: z.number().positive().optional(),
    age: z.number().int().nonnegative().nullish(),
    dateOfDeath: z.iso.date(),
    ward: text.nullish(),
    relationType: z.enum(RelationType).nullish(),
    relationNameEn: z.string().nullish(),
    relationNameKok: z.string().nullish(),
    funeralDate: z.iso.date().nullish(),
    startsFromChurch: z.boolean().default(false),
    homeTime: time,
    massTime: time,
    funeralDetailsUpdatedOn: z.iso.date().nullish(),
    youtubeLink: link,
    id: z.number().optional(),
    createdAt: z.iso.datetime().optional(),
    updatedAt: z.iso.datetime().optional(),
    publishedAt: z.iso.datetime().optional(),
  }),
});

const imported = {
  id: z.number().optional(),
  createdAt: z.iso.datetime().optional(),
  updatedAt: z.iso.datetime().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
};

const achievements = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/achievements" }),
  schema: z.object({
    ...imported,
    date: z.iso.date(),
    englishName: text,
    konkaniName: text,
    enAchievement: text,
    kokAchievement: text,
    bodyEn: text,
    bodyKok: text,
    cover: z
      .string()
      .regex(/^\/achievements-media\/[^/]+\.(jpe?g|webp|png|avif)$/i),
  }),
});

const magazines = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/pompeichem-falkem" }),
  schema: z
    .object({
      ...imported,
      issueName: text,
      dateOfPublish: z.iso.date(),
      magazineTitle: z.string().nullish(),
      specialEditionTitle: z.string().nullish(),
      specialEditionTitleKok: z.string().nullish(),
      cover: z
        .string()
        .regex(/^\/pompeichem-falkem-media\/[^/]+\.(jpe?g|webp|png|avif)$/i),
      pdf: z
        .string()
        .regex(/^\/falkem-pdfs\/[^/]+\.pdf$/i)
        .nullish(),
      archivePdf: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
      pdfUrl: z
        .url({ protocol: /^https$/ })
        .or(z.literal(""))
        .nullish(),
    })
    .refine(
      (d) => d.pdf || d.pdfUrl || d.archivePdf,
      "Provide a PDF upload or HTTPS link",
    )
    .transform(async (data) => {
      if (!data.pdf) return { ...data, uploadHash: undefined };
      const bytes = await readFile("public" + data.pdf);
      if (
        bytes.length > 20_000_000 ||
        bytes.subarray(0, 5).toString() !== "%PDF-"
      )
        throw new Error("Expected a PDF up to 20 MB");
      return {
        ...data,
        uploadHash: createHash("sha256").update(bytes).digest("hex"),
      };
    }),
});

const upcoming = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/upcoming-events" }),
  schema: z
    .object({
      title: text,
      eventDate: z.iso.date(),
      media: z
        .string()
        .regex(/^\/upcoming-media\/[^/]+\.(jpe?g|webp|png|avif|mp4|webm)$/i),
    })
    .transform(async (data) => {
      // PhotoSwipe needs real poster dimensions before opening.
      const video = /\.(mp4|webm)$/i.test(data.media);
      const { width, height } = video
        ? { width: 1280, height: 720 }
        : await sharp("public" + data.media).metadata();
      return { ...data, width, height, video };
    }),
});
const photo = z
  .string()
  .regex(/^\/directory-media\/[^/\\]+\.(jpe?g|png|webp|avif)$/i)
  .transform(async (url) => {
    const { width, height } = await sharp("public" + url).metadata();
    return { url, width, height };
  });
const updatedAt = z.iso.datetime().optional();
const position = z.number().int().positive();
const optional = z.string().nullish();
const officers = z
  .array(
    z.object({
      roleTitle: text,
      personName: text,
      gender: z.enum(["male", "female"]).optional(),
      order: z.number().nullish(),
    }),
  )
  .nullish();
const associations = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/associations" }),
  schema: z.object({
    position,
    updatedAt,
    updatedAtKok: updatedAt,
    nameEn: text,
    nameKok: text,
    summaryEn: optional,
    summaryKok: optional,
    aboutEn: optional,
    aboutKok: optional,
    groupImage: photo.nullish(),
    logo: photo.nullish(),
    officersEn: officers,
    officersKok: officers,
    socialLinks: z
      .array(
        z.object({
          platform: z.enum([
            "instagram",
            "facebook",
            "whatsapp",
            "website",
            "other",
          ]),
          url: z.url({ protocol: /^https?$/ }),
          label: z.string().optional(),
        }),
      )
      .nullish(),
  }),
});
const carousel = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/carousel" }),
  schema: z.object({
    position,
    updatedAt,
    title: text,
    image: photo,
  }),
});
const wards = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/wards" }),
  schema: z.object({
    wardName: text,
    updatedAt,
    familyCount: z.number().int().nonnegative(),
    wardLeaderImage: photo.nullish(),
    wardLeaderSex: z.enum(["Male", "Female"]).nullish(),
    wardLeaderEn: optional,
    wardLeaderKok: optional,
    wardRepresentative1En: optional,
    wardRepresentative1Kok: optional,
    wardRepresentative2En: optional,
    wardRepresentative2Kok: optional,
  }),
});
const parishPriestMessage = defineCollection({
  loader: glob({
    pattern: "*.json",
    base: "./src/content/parish-priest-message",
  }),
  schema: z.object({
    parishPriestNameEn: optional,
    parishPriestNameKok: optional,
    messageEn: optional,
    messageKok: optional,
    parishPriestImage: photo.nullish(),
  }),
});

const financeCommittee = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/finance-committee" }),
  schema: z.object({
    sNo: z.number().int().positive(),
    nameEn: optional,
    nameKok: optional,
    positionEn: optional,
    positionKok: optional,
    image: photo.nullish(),
    updatedAt,
  }),
});
const pastoralCoreCommittee = defineCollection({
  loader: glob({
    pattern: "*.json",
    base: "./src/content/pastoral-core-committee",
  }),
  schema: z.object({
    sNo: z.number().int().positive(),
    nameEn: optional,
    nameKok: optional,
    positionEn: optional,
    positionKok: optional,
    image: photo.nullish(),
    updatedAt,
  }),
});
const pastoralCouncil = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/pastoral-council" }),
  schema: z.object({
    sNo: z.number().int().positive(),
    nameEn: optional,
    nameKok: optional,
    associationEn: optional,
    associationKok: optional,
    positionEn: optional,
    positionKok: optional,
    updatedAt,
  }),
});
const pastoralCouncilImage = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/pastoral-council-image" }),
  schema: z.object({ pastoralCouncilImage: photo.nullish() }),
});

const pastoralCommissions = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/pastoral-commissions" }),
  schema: z.object({
    pastoralCommissionsTitleEn: optional,
    pastoralCommissionsTitleKok: optional,
    totalCommissions: z.number().int().nonnegative(),
    coordinatorName: optional,
    commissions: z.array(z.object({
      commissionTitleEn: optional,
      commissionTitleKok: optional,
      convenorNameEn: optional,
      convenorNameKok: optional,
      convenorSex: optional,
      convenorImage: photo.nullish(),
      subCommissions: z.array(z.object({ titleEn: optional, titleKok: optional, secretaryEn: optional, secretaryKok: optional })).default([]),
    })).default([]),
    updatedAt,
  }),
});

const contact = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/contact" }),
  schema: z.object({
    secretaryNameEn: optional,
    secretaryNameKok: optional,
    email: optional,
    contactNumber: optional,
  }),
});

const popesIntentions = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/popes-intentions" }),
  schema: z.object({
    month: z.string().regex(/^(0[1-9]|1[0-2])$/),
    year: z.number().int().min(1000).max(9999),
    monthlyIntentionEn: optional,
    monthlyIntentionKok: optional,
  }),
});

const galleryImages = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/gallery-images" }),
  schema: z.object({
    title: optional,
    createdAt: z.iso.date(),
    image: z.array(z.string().regex(/^\/gallery-media\/[^/]+\.(?:jpe?g|png|webp|avif)$/i)).min(1),
    thumbnails: z.record(z.string(), z.string().regex(/^\/gallery-media\/[a-f0-9]{64}\.webp$/)).optional(),
    imageAlt: z.array(z.object({
      url: z.string().regex(/^\/gallery-media\/[^/]+\.(?:jpe?g|png|webp|avif)$/i),
      alternativeText: optional,
    })).optional(),
  }).transform(async (data) => ({
    ...data,
    image: await Promise.all(data.image.map(async (url) => {
      const { width, height } = await sharp("public" + url).metadata();
      return { url, thumbnail: data.thumbnails?.[url], alternativeText: data.imageAlt?.find((item) => item.url === url)?.alternativeText, width, height };
    })),
  })),
});

const prayerForYear = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/prayer-for-year" }),
  schema: z.object({
    year: z.number().int().min(1000).max(9999).optional(),
    enTitle: optional, kokTitle: optional, enPrayer: optional, kokPrayer: optional,
    enLogo: optional, kokLogo: optional, additionalMedia: z.array(z.string()).optional(),
    youtubeLink: optional, moreInfoLink: optional,
  }),
});

const clergy = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/clergy" }),
  schema: z.object({
    sNo: z.number().int().positive(), nameEn: optional, nameKok: optional,
    servicePeriodEn: optional, servicePeriodKok: optional,
    role: z.enum(["Parish Priest", "Deacon"]), image: photo.nullish(), updatedAt,
  }),
});

const exOfficeBearers = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/ex-office-bearers" }),
  schema: z.object({
    nameEn: text,
    nameKok: text,
    role: z.enum(ExOfficeBearersRole),
    image: photo.nullish(),
    terms: z
      .array(
        z.object({
          termNo: z.number().int().positive(),
          startDate: z.iso.date(),
          endDate: z.iso.date().or(z.literal("")).nullish(),
        }),
      )
      .nullish(),
    createdAt: z.iso.datetime().nullish(),
    updatedAt,
  }),
});

const religiousVocations = defineCollection({
  loader: glob({
    pattern: "*.json",
    base: "./src/content/religious-vocations",
  }),
  schema: z.object({
    englishName: text,
    konkaniName: text,
    role: z.enum(ReligiousVocationRole),
    ward: text,
    image: photo.nullish(),
    englishCongregationName: optional,
    konkaniCongregationName: optional,
    englishParentsName: optional,
    konkaniParentsName: optional,
    dateOfBirth: z.iso.date().or(z.literal("")).nullish(),
    dateOfDeath: z.iso.date().or(z.literal("")).nullish(),
    updatedAt,
  }),
});

export const collections = {
  exOfficeBearers,
  religiousVocations,
  clergy,
  prayerForYear,
  galleryImages,
  popesIntentions,
  contact,
  associations,
  wards,
  carousel,
  events,
  obituaries,
  achievements,
  magazines,
  upcoming,
  parishPriestMessage,
  financeCommittee,
  pastoralCoreCommittee,
  pastoralCouncil,
  pastoralCouncilImage,
  pastoralCommissions,
};
