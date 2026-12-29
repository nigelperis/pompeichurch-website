import associations from "./data/event-associations.json";
import commissions from "./data/event-commissions.json";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { RelationType } from "./enums/obituary";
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
    associationSlug: z.enum(associations.map((a) => a.id)).nullish(),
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
export const collections = {
  events,
  obituaries,
  achievements,
  magazines,
  upcoming,
};
