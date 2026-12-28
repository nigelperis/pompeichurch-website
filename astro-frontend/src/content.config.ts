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
export const collections = { events };
