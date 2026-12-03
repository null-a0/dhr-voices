// Documents read from Firestore or IndexedDB are checked here, so a malformed one is skipped
// instead of breaking a page.
import { z } from "zod";
import type { ByLang, CommunityPlaceDoc, Story } from "@/types";

/** Firestore Timestamp, epoch milliseconds, or missing → epoch milliseconds. */
const timestamp = z.unknown().transform((value): number => {
  if (typeof value === "number") return value;
  const toMillis = (value as { toMillis?: () => number } | null)?.toMillis;
  return typeof toMillis === "function" ? toMillis.call(value) : 0;
});

const lang = z.enum(["en", "hi", "ne", "bn"]);
const byLang = z
  .record(z.string(), z.string())
  .optional()
  .catch({})
  .transform((value) => (value ?? {}) as ByLang);

const voiceProfile = z
  .object({
    gender: z.enum(["female", "male", "unknown"]),
    age: z.enum(["child", "young", "adult", "elder"]),
    pace: z.enum(["slow", "medium", "fast"]),
    tone: z.string().catch(""),
  })
  .nullish()
  .catch(null)
  .transform((value) => value ?? null);

const storyDoc = z.object({
  placeId: z.string(),
  name: z.string().catch("Friend"),
  role: z.string().catch("visitor"),
  lang: lang.catch("en"),
  text: z.string().catch(""),
  translations: byLang,
  hasAudio: z.boolean().catch(false),
  audioMime: z.string().nullish(),
  audioPath: z.string().nullish(),
  voice: voiceProfile,
  hasPhoto: z.boolean().catch(false),
  status: z.enum(["pending", "approved", "rejected", "hidden"]).catch("pending"),
  likes: z.number().catch(0),
  uid: z.string().optional(),
  createdAt: timestamp,
});

const placeDoc = z.object({
  name: z.string(),
  description: z.string().catch(""),
  lang: lang.catch("en"),
  translations: byLang,
  lat: z.number().nullish().transform((value) => value ?? null),
  lng: z.number().nullish().transform((value) => value ?? null),
  status: z.enum(["pending", "approved", "rejected"]).catch("pending"),
  uid: z.string().optional(),
  createdAt: timestamp,
});

export function parseStory(id: string, data: unknown): Story | null {
  const result = storyDoc.safeParse(data);
  if (!result.success) {
    console.warn(`[stories] skipped malformed story ${id}`, result.error.issues);
    return null;
  }
  return { id, ...result.data };
}

export function parsePlace(id: string, data: unknown): CommunityPlaceDoc | null {
  const result = placeDoc.safeParse(data);
  if (!result.success) {
    console.warn(`[places] skipped malformed place ${id}`, result.error.issues);
    return null;
  }
  return { id, ...result.data };
}

export const isPresent = <T>(value: T | null): value is T => value !== null;
