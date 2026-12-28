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
    associationSlug: z.string().nullish(),
    pastoralCommissions: z.string().nullish(),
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
export const collections = { events, obituaries };
