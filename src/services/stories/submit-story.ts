// Sending a visitor's story (and, optionally, a new place) for review.
import { aiAvailable } from "@/services/ai/client";
import { detectVoice } from "@/services/ai/transcribe";
import { translateAll } from "@/services/ai/translate";
import { repositories, type NewStory } from "@/services/repositories";
import type { ByLang, LangCode, MediaData, User, VoiceProfile } from "@/types";

export interface NewPlaceDraft {
  name: string;
  description: string;
  location: { lat: number; lng: number } | null;
}

export interface StoryDraft {
  name: string;
  role: string;
  /** A place id, or null when the story comes with a new place. */
  placeId: string | null;
  newPlace: NewPlaceDraft | null;
  lang: LangCode;
  text: string;
  recording: MediaData | null;
  /** How the storyteller sounds, if already known from the transcription. */
  voice: VoiceProfile | null;
  photo: MediaData | null;
}

/** Every language in one request; if that fails, just the original (our team translates later). */
async function translationsOf(text: string, lang: LangCode): Promise<{ translations: ByLang; translated: boolean }> {
  try {
    return { translations: await translateAll(text, lang), translated: true };
  } catch {
    return { translations: { [lang]: text }, translated: false };
  }
}

/** Sends the story; `onStep` describes each step for the visitor. Returns the place id. */
export async function submitStory(draft: StoryDraft, user: User, onStep: (message: string) => void): Promise<string> {
  onStep("Translating into the other languages…");
  const { translations, translated } = await translationsOf(draft.text, draft.lang);
  if (!translated) onStep("Translation will be done by our team.");

  // How the storyteller sounds, so translations can be read in a similar natural voice.
  let voice = draft.voice;
  if (draft.recording && !voice && aiAvailable()) {
    onStep("Listening to your voice…");
    voice = await detectVoice(draft.recording).catch((error) => {
      console.warn(error);
      return null;
    });
  }

  let placeId = draft.placeId;
  if (draft.newPlace) {
    // The description is translated now, once, so the place's page works in every language.
    onStep("Translating the place description…");
    const { translations: placeTranslations } = await translationsOf(draft.newPlace.description, draft.lang);
    onStep("Saving the new place…");
    placeId = await repositories.places.add(
      {
        name: draft.newPlace.name,
        description: draft.newPlace.description,
        lang: draft.lang,
        translations: placeTranslations,
        lat: draft.newPlace.location?.lat ?? null,
        lng: draft.newPlace.location?.lng ?? null,
      },
      user.uid,
    );
  }
  if (!placeId) throw new Error("Choose a place for your story.");

  onStep("Saving…");
  const story: NewStory = {
    placeId,
    name: draft.name,
    role: draft.role,
    lang: draft.lang,
    text: draft.text,
    translations,
    voice: voice ?? null,
  };
  await repositories.stories.add(story, { audio: draft.recording, photo: draft.photo }, user.uid);
  return placeId;
}
