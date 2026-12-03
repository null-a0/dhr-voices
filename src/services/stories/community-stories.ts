// Community stories: what a visitor hears, and the media behind them.
import { LANG_CODES } from "@/config/app";
import { base64ToObjectUrl, blobToBase64 } from "@/lib/encoding";
import { langName } from "@/lib/languages";
import { splitSentences } from "@/lib/text";
import { type VoiceJob, naturalVoiceFor, queueVoices } from "@/services/audio/natural-voice";
import type { Track } from "@/services/audio/types";
import { matchVoice, storyVoiceKey } from "@/services/audio/voice-match";
import { fileUrl } from "@/services/firebase/storage";
import { findPlace } from "@/services/places/community-places";
import { repositories } from "@/services/repositories";
import { wantsNaturalVoice } from "@/services/preferences";
import type { LangCode, MediaData, Story } from "@/types";

/** Approved stories, or an empty list if they can't be loaded right now. */
export async function approvedStories(): Promise<Story[]> {
  try {
    return await repositories.stories.list("approved");
  } catch (error) {
    console.warn("[stories] could not load", error);
    return [];
  }
}

/** The text shown on a card: the translation in `lang` when there is one. */
export const storyTextIn = (story: Story, lang: LangCode) =>
  (lang !== story.lang && story.translations[lang]) || story.text;

/** The storyteller's real voice: Cloud Storage (newer stories) or the database (older ones). */
export async function recordingUrl(story: Story): Promise<string | null> {
  if (story.audioPath) {
    const url = await fileUrl(story.audioPath);
    if (url) return url;
  }
  const audio = await repositories.stories.recording(story.id);
  return audio ? base64ToObjectUrl(audio.data, audio.mime) : null;
}

/** The recording as base64, for Gemini to analyse the voice. */
export async function recordingData(story: Story): Promise<MediaData | null> {
  if (story.audioPath) {
    const url = await fileUrl(story.audioPath);
    if (url) {
      try {
        const blob = await (await fetch(url)).blob(); // needs CORS on the bucket
        return { data: await blobToBase64(blob), mime: blob.type || story.audioMime || "audio/webm" };
      } catch (error) {
        console.warn("[stories] recording download failed (bucket CORS?)", error);
      }
    }
  }
  return repositories.stories.recording(story.id);
}

const photoUrls = new Map<string, Promise<string | null>>();

/** The photo shared with a story, as an object URL (fetched once per visit). */
export function storyPhotoUrl(storyId: string): Promise<string | null> {
  let url = photoUrls.get(storyId);
  if (!url) {
    url = repositories.stories
      .photo(storyId)
      .then((photo) => (photo ? base64ToObjectUrl(photo.data, photo.mime) : null))
      .catch(() => {
        photoUrls.delete(storyId);
        return null;
      });
    photoUrls.set(storyId, url);
  }
  return url;
}

/** Play-button keys: the button that started a track shows its loading / playing state. */
export const storyTrackKey = {
  real: (story: Story) => `${story.id}:real`,
  read: (story: Story, lang: LangCode, phone = false) => `${story.id}:${lang}${phone ? ":phone" : ""}`,
};

/**
 * What a visitor hears for a community story in `lang`:
 *  • the REAL recording when it's in that language;
 *  • otherwise the text, read by the natural AI voice closest to the storyteller's own voice
 *    (made once, then cached for everyone), with the phone voice as backup.
 * `phone: true` forces the phone voice (offline, costs nothing).
 */
export function storyTrack(story: Story, lang: LangCode, { phone = false } = {}): Track {
  const title = `${story.name} · ${findPlace(story.placeId)?.name ?? ""}`;
  const media = story.hasPhoto
    ? { image: () => storyPhotoUrl(story.id), imageAlt: `Photo shared by ${story.name}` }
    : {};
  const useNatural = !phone && wantsNaturalVoice();
  const makeOtherVoices = useNatural ? () => queueVoices(storyVoiceJobs(story)) : undefined;

  if (story.hasAudio && story.lang === lang && !phone) {
    return {
      kind: "audio",
      key: storyTrackKey.real(story),
      title,
      subtitle: `Real voice · ${langName(story.lang)}`,
      getSrc: () => recordingUrl(story),
      onDone: makeOtherVoices,
      ...media,
    };
  }

  const translated = lang === story.lang ? story.text : story.translations[lang];
  const textLang = translated ? lang : story.lang;
  const text = translated || story.text;
  const { voice, tone, matched } = matchVoice(story.voice);
  const what = !translated
    ? `${langName(lang)} version not ready: playing ${langName(story.lang)}`
    : lang === story.lang
      ? `Read aloud · ${langName(lang)}`
      : `Translated · ${langName(lang)}`;
  const voiceLabel = matched ? "AI voice matched to the storyteller" : "AI voice";

  return {
    kind: "speech",
    key: storyTrackKey.read(story, lang, phone),
    title,
    subtitle: useNatural ? `${what} · ${voiceLabel}` : `${what} · phone voice`,
    sentences: splitSentences(text),
    lang: textLang,
    natural: useNatural
      ? () => naturalVoiceFor({ cacheKey: storyVoiceKey(story.id, textLang, voice, tone, text), text, options: { lang: textLang, voice, tone } })
      : undefined,
    onDone: makeOtherVoices,
    ...media,
  };
}

/** Natural-voice jobs for every language of a story, except the one with the real recording. */
function storyVoiceJobs(story: Story): VoiceJob[] {
  const { voice, tone } = matchVoice(story.voice);
  const jobs: VoiceJob[] = [];
  for (const lang of LANG_CODES) {
    if (story.hasAudio && lang === story.lang) continue;
    const text = lang === story.lang ? story.text : story.translations[lang];
    if (text) jobs.push({ cacheKey: storyVoiceKey(story.id, lang, voice, tone, text), text, options: { lang, voice, tone } });
  }
  return jobs;
}

/**
 * Admin: makes and stores the matched-voice audio for every language now, so visitors never wait.
 * Returns how many voices are ready.
 */
export async function prepareStoryVoices(story: Story, onLanguage: (lang: LangCode) => void = () => {}): Promise<number> {
  let ready = 0;
  for (const job of storyVoiceJobs(story)) {
    onLanguage(job.options.lang);
    try {
      // On the free limit this queues the voice: it is made in the background as soon as allowed.
      if (await naturalVoiceFor(job)) ready++;
    } catch (error) {
      console.warn(error);
    }
  }
  return ready;
}
