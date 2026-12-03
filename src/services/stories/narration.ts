// The narrated version of a place's heritage story or AI story: which voice reads it, the track the
// player plays, and the natural voice in the other languages (made in the background, once, for everyone).
import { HERITAGE_VOICE, LANG_CODES, NARRATORS, STYLES } from "@/config/app";
import { hash } from "@/lib/hash";
import { langName } from "@/lib/languages";
import { splitSentences } from "@/lib/text";
import { aiAvailable } from "@/services/ai/client";
import { naturalVoiceAvailable } from "@/services/ai/speech";
import { type VoiceJob, naturalVoiceFor, queueVoices } from "@/services/audio/natural-voice";
import type { SpeechTrack } from "@/services/audio/types";
import { getDeviceVoice } from "@/services/audio/voice-cache";
import { narrationVoiceKey } from "@/services/audio/voice-match";
import type { ResolvedText } from "@/services/places/heritage-translations";
import { savedHeritageText, translateHeritage } from "@/services/places/heritage-translations";
import { wantsNaturalVoice } from "@/services/preferences";
import type { AiOpts, AiStoryText, ByLang, LangCode, Place } from "@/types";
import { baseText, translateAiStory } from "./ai-story-texts";

export type StoryMode = "heritage" | "ai";

const HERITAGE_TONE = "a warm, clear heritage guide";

export interface Narration {
  place: Place;
  mode: StoryMode;
  options: AiOpts;
}

/** Who reads the story: the chosen narrator for AI stories, a calm guide for heritage stories. */
export function narratorVoice({ mode, options }: Pick<Narration, "mode" | "options">) {
  if (mode === "heritage") return { voice: HERITAGE_VOICE, tone: HERITAGE_TONE, rate: 1, pitch: 1, label: "narrator" };
  const narrator = NARRATORS[options.narrator];
  return { voice: narrator.voice, tone: narrator.tone, rate: narrator.rate, pitch: narrator.pitch, label: narrator.label };
}

export const narrationTrackKey = (narration: Narration, text: ResolvedText) =>
  `${narration.mode}:${narration.place.id}:${text.lang}:${hash(text.text)}`;

export function narrationVoiceJob(narration: Narration, text: ResolvedText): VoiceJob {
  const { voice, tone } = narratorVoice(narration);
  return { cacheKey: narrationVoiceKey(voice, text.lang, text.text), text: text.text, options: { lang: text.lang, voice, tone } };
}

/** True when this exact narration's natural voice is already on the device. */
export async function narrationVoiceSaved(narration: Narration, text: ResolvedText) {
  return wantsNaturalVoice() && !!(await getDeviceVoice(narrationVoiceJob(narration, text).cacheKey));
}

interface TrackHooks {
  /** Called while the natural voice is being fetched or made (to show "please wait"). */
  onPreparing?: () => () => void;
  /** The story (AI mode) to make the other languages' voices from when it ends. */
  aiStory?: AiStoryText | null;
}

export function narrationTrack(narration: Narration, text: ResolvedText, { onPreparing, aiStory }: TrackHooks = {}): SpeechTrack {
  const { place, mode, options } = narration;
  const narrator = narratorVoice(narration);
  const job = narrationVoiceJob(narration, text);
  const useNatural = wantsNaturalVoice();
  const isAi = mode === "ai";

  return {
    kind: "speech",
    key: narrationTrackKey(narration, text),
    sentences: splitSentences(text.text),
    lang: text.lang,
    rate: narrator.rate,
    pitch: narrator.pitch,
    title: isAi ? `${place.name} · ${narrator.label}` : place.name,
    subtitle: isAi
      ? `AI story · ${STYLES[options.style].label} · ${langName(text.lang)}`
      : `Heritage story · ${langName(text.lang)}`,
    natural: useNatural
      ? async () => {
          const saved = await getDeviceVoice(job.cacheKey);
          if (saved) return saved;
          const done = onPreparing?.();
          try {
            return await naturalVoiceFor(job);
          } finally {
            done?.();
          }
        }
      : undefined,
    onDone: useNatural ? () => void voiceOtherLanguages(narration, text.lang, aiStory ?? null) : undefined,
  };
}

/** Natural voice for the SAME story in every other language, made once and saved for everyone. */
async function voiceOtherLanguages(narration: Narration, playedLang: LangCode, aiStory: AiStoryText | null) {
  if (!naturalVoiceAvailable()) return;
  const { place, mode, options } = narration;
  const others = LANG_CODES.filter((lang) => lang !== playedLang);
  const texts: ByLang = {};

  if (mode === "ai") {
    if (!aiStory || !baseText(aiStory)) return;
    const complete = others.some((lang) => !aiStory.textByLang[lang]) ? await translateAiStory(place.id, options, aiStory) : aiStory;
    Object.assign(texts, complete.textByLang);
  } else {
    const fill = async () => {
      for (const lang of others) texts[lang] ??= (await savedHeritageText(place, lang)) ?? undefined;
    };
    await fill();
    if (others.some((lang) => !texts[lang]) && aiAvailable()) {
      await translateHeritage(place).catch(() => {});
      await fill();
    }
  }

  const jobs = others.flatMap((lang) => {
    const text = texts[lang];
    return text ? [narrationVoiceJob(narration, { text, lang })] : [];
  });
  queueVoices(jobs);
}
