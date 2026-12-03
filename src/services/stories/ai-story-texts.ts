// AI stories: text for each set of choices (narrator, style, length, audience), in every language.
// TOKEN STRATEGY: a story is translated into ALL languages in ONE request, once, when it is created
// (or the first time anyone needs it). The result is saved on the device AND in the shared online
// cache, so later plays and language switches only read caches, for every visitor.
// Lookup order everywhere: this device → shared online cache → (only if nobody has it) Gemini.
import { LANG_CODES } from "@/config/app";
import { hash } from "@/lib/hash";
import { langName } from "@/lib/languages";
import { LOCAL_KEYS, readJson, writeJson } from "@/lib/local-store";
import { singleFlight } from "@/lib/async";
import { aiAvailable } from "@/services/ai/client";
import { aiReason } from "@/services/ai/errors";
import { translateAll, translateOne } from "@/services/ai/translate";
import type { ResolvedText } from "@/services/places/heritage-translations";
import {
  addSharedTranslations,
  aiStoryKey,
  getSharedAiStory,
  putSharedAiStory,
} from "@/services/shared-cache/ai-stories";
import type { AiOpts, AiStoryText, ByLang, LangCode } from "@/types";

const deviceKey = (placeId: string, opts: AiOpts) =>
  LOCAL_KEYS.aiStory(`${placeId}:${opts.narrator}:${opts.style}:${opts.length}:${opts.audience}`);

export const baseText = (story: AiStoryText | null | undefined) => story?.textByLang[story.baseLang];

/** The story saved on this device for these choices. */
export const deviceAiStory = (placeId: string, opts: AiOpts) => readJson<AiStoryText>(deviceKey(placeId, opts));

const saveOnDevice = (placeId: string, opts: AiOpts, story: AiStoryText) => writeJson(deviceKey(placeId, opts), story);

/** Adds translations of the SAME story (same base text) from another copy. Returns a new object. */
function withTranslationsFrom(story: AiStoryText, other: AiStoryText | null): AiStoryText {
  if (!other || baseText(other) !== baseText(story)) return story;
  return { ...story, textByLang: { ...other.textByLang, ...story.textByLang } };
}

/** Another visitor may already have written a story with these choices. */
export async function findSharedAiStory(placeId: string, opts: AiOpts): Promise<AiStoryText | null> {
  const shared = await getSharedAiStory(aiStoryKey(placeId, opts));
  if (shared) saveOnDevice(placeId, opts, shared);
  return shared;
}

/** Saves a newly written story on the device and shares it; then translates it in the background. */
export function saveNewAiStory(placeId: string, opts: AiOpts, story: AiStoryText) {
  saveOnDevice(placeId, opts, story);
  const shared = putSharedAiStory(aiStoryKey(placeId, opts), placeId, opts, story);
  void translateAiStory(placeId, opts, story, shared);
}

const translateOnce = singleFlight<string, AiStoryText>();

/**
 * Translates the story into every missing language in ONE request (at most once per story) and
 * saves the result on the device and online. `afterShared` waits until the story itself is online.
 */
export function translateAiStory(
  placeId: string,
  opts: AiOpts,
  story: AiStoryText,
  afterShared: Promise<unknown> = Promise.resolve(),
): Promise<AiStoryText> {
  const base = baseText(story);
  if (!base) return Promise.resolve(story);
  const jobKey = `${deviceKey(placeId, opts)}|${hash(base)}`;
  return translateOnce(jobKey, async () => {
    if (!aiAvailable() || LANG_CODES.every((lang) => story.textByLang[lang])) return story;
    try {
      const all = await translateAll(base, story.baseLang);
      const added: ByLang = {};
      for (const lang of LANG_CODES) {
        const text = all[lang];
        if (!story.textByLang[lang] && text) added[lang] = text;
      }
      const translated = { ...story, textByLang: { ...story.textByLang, ...added } };
      saveOnDevice(placeId, opts, translated);
      await afterShared;
      await addSharedTranslations(aiStoryKey(placeId, opts), base, added);
      return translated;
    } catch (error) {
      console.warn("[translate] AI story translations failed", error);
      return story;
    }
  });
}

/**
 * The story in `lang`. Returns the (possibly updated) story too, so the caller can keep it.
 * Steps: already known → translations in progress / on this device → shared online → translate all
 * languages at once → just this one language. Falls back to the base language with a note.
 */
export async function aiStoryTextIn(
  placeId: string,
  opts: AiOpts,
  story: AiStoryText,
  lang: LangCode,
): Promise<{ resolved: ResolvedText; story: AiStoryText } | null> {
  const base = baseText(story);
  if (!base) return null;
  const done = (current: AiStoryText) => ({ resolved: { text: current.textByLang[lang]!, lang }, story: current });
  if (story.textByLang[lang]) return done(story);

  let current = withTranslationsFrom(story, deviceAiStory(placeId, opts));
  if (current.textByLang[lang]) return done(current);

  current = withTranslationsFrom(current, await getSharedAiStory(aiStoryKey(placeId, opts)));
  if (current.textByLang[lang]) {
    saveOnDevice(placeId, opts, current);
    return done(current);
  }

  current = await translateAiStory(placeId, opts, current);
  if (current.textByLang[lang]) return done(current);

  let reason = aiAvailable() ? "AI error" : "offline";
  if (aiAvailable()) {
    try {
      const text = (await translateOne(base, current.baseLang, lang)).trim();
      if (text) {
        current = { ...current, textByLang: { ...current.textByLang, [lang]: text } };
        saveOnDevice(placeId, opts, current);
        void addSharedTranslations(aiStoryKey(placeId, opts), base, { [lang]: text });
        return done(current);
      }
    } catch (error) {
      console.warn("[translate] one language failed", error);
      reason = aiReason(error);
    }
  }
  return {
    story: current,
    resolved: {
      text: base,
      lang: current.baseLang,
      note: `Couldn't translate into ${langName(lang)} right now (${reason}): playing ${langName(current.baseLang)}. Change the language again to retry.`,
    },
  };
}

/** Like target for one exact AI story (any language). */
export const aiStoryLikeTarget = (placeId: string, opts: AiOpts, story: AiStoryText) => {
  const base = baseText(story);
  return base ? `ai_${aiStoryKey(placeId, opts)}_${hash(base)}` : null;
};
