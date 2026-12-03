// Translations of the heritage stories into Hindi, Nepali and Bengali.
// Sources, lowest priority first: the bundled JSON (works offline), translations made on the fly for
// visitors, and the admin's checked translations.
// TOKEN STRATEGY: a story is translated into ALL languages in ONE request, once, then shared with
// every visitor; later plays only read the caches.
import { LANG_CODES } from "@/config/app";
import { singleFlight } from "@/lib/async";
import { LOCAL_KEYS, readJson, writeJson } from "@/lib/local-store";
import { aiAvailable } from "@/services/ai/client";
import { aiReason } from "@/services/ai/errors";
import { translateAll, translateOne } from "@/services/ai/translate";
import { firebase } from "@/services/firebase/client";
import { DEMO_MODE } from "@/config/app";
import { repositories } from "@/services/repositories";
import type { HeritageTranslations } from "@/services/repositories";
import { getVisitorTranslations, putVisitorTranslations } from "@/services/shared-cache/heritage-auto";
import type { ByLang, LangCode, Place } from "@/types";
import { langName } from "@/lib/languages";

const BUNDLED_URL = "/data/heritage-translations.json";

let merged: HeritageTranslations | null = null;

function mergeInto(base: HeritageTranslations, extra: HeritageTranslations): HeritageTranslations {
  const out = { ...base };
  for (const placeId of Object.keys(extra)) out[placeId] = { ...base[placeId], ...extra[placeId] };
  return out;
}

async function fetchBundled(): Promise<HeritageTranslations> {
  try {
    const response = await fetch(BUNDLED_URL);
    return response.ok ? ((await response.json()) as HeritageTranslations) : {};
  } catch {
    return {}; // offline and not cached yet
  }
}

/** Every known heritage translation, merged. Cached once the online sources could be read. */
export async function heritageTranslations(): Promise<HeritageTranslations> {
  if (merged) return merged;
  let all = await fetchBundled();
  const canReadOnline = DEMO_MODE || firebase() !== null;
  try {
    if (!DEMO_MODE) all = mergeInto(all, await getVisitorTranslations());
    if (canReadOnline) all = mergeInto(all, await repositories.translations.list());
  } catch {
    // Use what we have.
  }
  if (canReadOnline) merged = all; // don't cache before Firebase is ready
  return all;
}

/** Admin: save a checked translation (it wins over every other source). */
export async function saveCheckedTranslation(placeId: string, lang: LangCode, text: string) {
  await repositories.translations.save(placeId, lang, text);
  remember(placeId, { [lang]: text });
}

function remember(placeId: string, byLang: ByLang) {
  if (merged) merged[placeId] = { ...merged[placeId], ...byLang };
  for (const [lang, text] of Object.entries(byLang)) {
    writeJson(LOCAL_KEYS.heritageTranslation(placeId, lang), text);
  }
}

const sourceLang = (place: Place): LangCode => place.storyLang ?? "en";

/** The story in `lang` if it is already available anywhere (no AI call), else null. */
export async function savedHeritageText(place: Place, lang: LangCode): Promise<string | null> {
  if (lang === sourceLang(place)) return place.story;
  const ready = place.translations?.[lang];
  if (ready) return ready;
  const all = await heritageTranslations();
  return all[place.id]?.[lang] ?? readJson<string>(LOCAL_KEYS.heritageTranslation(place.id, lang));
}

const translateOnce = singleFlight<string, void>();

/** Translates the story into every missing language in ONE request and shares the result. */
export function translateHeritage(place: Place): Promise<void> {
  return translateOnce(place.id, async () => {
    const known = (await heritageTranslations())[place.id] ?? {};
    const all = await translateAll(place.story, sourceLang(place));
    const missing: ByLang = {};
    for (const lang of LANG_CODES) {
      const text = all[lang];
      if (lang !== sourceLang(place) && text && !known[lang]) missing[lang] = text;
    }
    remember(place.id, missing);
    await putVisitorTranslations(place.id, missing);
  });
}

export interface ResolvedText {
  text: string;
  lang: LangCode;
  /** Shown when the story plays in another language than asked. */
  note?: string;
}

/**
 * The heritage story in `lang`: from the caches, or translated now (all languages at once, then just
 * this one as a backup). Falls back to the original language with a note.
 */
export async function heritageTextIn(place: Place, lang: LangCode, onTranslating?: () => void): Promise<ResolvedText> {
  const saved = await savedHeritageText(place, lang);
  if (saved) return { text: saved, lang };

  const original = sourceLang(place);
  if (!aiAvailable()) {
    return {
      text: place.story,
      lang: original,
      note: `${langName(lang)} version isn't ready yet (needs internet once): playing ${langName(original)}.`,
    };
  }

  onTranslating?.();
  let reason = "AI error";
  try {
    await translateHeritage(place);
  } catch (error) {
    console.warn("[translate] all languages failed", error);
    reason = aiReason(error);
  }
  let text = readJson<string>(LOCAL_KEYS.heritageTranslation(place.id, lang));
  if (!text) {
    try {
      text = await translateOne(place.story, original, lang);
      if (text) {
        remember(place.id, { [lang]: text });
        await putVisitorTranslations(place.id, { [lang]: text });
      }
    } catch (error) {
      console.warn("[translate] one language failed", error);
      reason = aiReason(error);
    }
  }
  if (text) return { text, lang };
  return {
    text: place.story,
    lang: original,
    note: `Couldn't translate into ${langName(lang)} right now (${reason}): playing ${langName(original)}. Change the language again to retry.`,
  };
}
