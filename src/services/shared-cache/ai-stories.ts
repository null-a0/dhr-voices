// aiStories/{place_narrator_style_length_audience} = { placeId, opts, baseLang, textByLang, updatedAt }
// A story generated once is reused by every visitor who picks the same options.
import { firestore } from "@/services/firebase/client";
import type { AiOpts, AiStoryText, ByLang, LangCode } from "@/types";
import { cachedRead, cachedWrite } from "./guard";

const COLLECTION = "aiStories";

export const aiStoryKey = (placeId: string, opts: AiOpts) =>
  [placeId, opts.narrator, opts.style, opts.length, opts.audience].join("_");

export function getSharedAiStory(key: string): Promise<AiStoryText | null> {
  return cachedRead("story", null, async () => {
    const { db, fs } = firestore();
    const snapshot = await fs.getDoc(fs.doc(db, COLLECTION, key));
    if (!snapshot.exists()) return null;
    const data = snapshot.data() as AiStoryText;
    return data.textByLang?.[data.baseLang] ? { baseLang: data.baseLang, textByLang: data.textByLang } : null;
  });
}

/** A new story or a new version replaces the shared one. */
export function putSharedAiStory(key: string, placeId: string, opts: AiOpts, story: AiStoryText): Promise<void> {
  return cachedWrite("story", () => {
    const { db, fs } = firestore();
    const { narrator, style, length, audience } = opts;
    return fs.setDoc(fs.doc(db, COLLECTION, key), {
      placeId,
      opts: { narrator, style, length, audience },
      baseLang: story.baseLang,
      textByLang: story.textByLang,
      updatedAt: fs.serverTimestamp(),
    });
  });
}

/** Adds translations, but only while the shared story is still the one they were made from. */
export function addSharedTranslations(key: string, baseText: string, byLang: ByLang): Promise<void> {
  if (!Object.keys(byLang).length) return Promise.resolve();
  return cachedWrite("translations", () => {
    const { db, fs } = firestore();
    const ref = fs.doc(db, COLLECTION, key);
    return fs.runTransaction(db, async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists()) return;
      const current = snapshot.data() as AiStoryText;
      if (current.textByLang?.[current.baseLang] !== baseText) return;

      const missing: Record<string, string> = {};
      for (const [lang, text] of Object.entries(byLang)) {
        if (text && !current.textByLang[lang as LangCode]) missing[`textByLang.${lang}`] = text;
      }
      if (Object.keys(missing).length) {
        tx.update(ref, { ...missing, updatedAt: fs.serverTimestamp() });
      }
    });
  });
}
