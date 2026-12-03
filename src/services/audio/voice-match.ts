// A community storyteller's voice → the closest Gemini voice.
// Gemini can't copy a real person's voice; it has preset voices. We pick the one that best matches
// the speaker's gender and age, and ask it to speak with the same tone and pace. Always labelled as AI.
import { hash } from "@/lib/hash";
import type { LangCode, VoiceProfile } from "@/types";

const VOICES: Record<VoiceProfile["gender"], Record<VoiceProfile["age"], string>> = {
  female: { child: "Leda", young: "Autonoe", adult: "Sulafat", elder: "Gacrux" },
  male: { child: "Leda", young: "Puck", adult: "Achird", elder: "Algenib" },
  unknown: { child: "Leda", young: "Zephyr", adult: "Kore", elder: "Gacrux" },
};
const AGE_WORDS: Record<VoiceProfile["age"], string> = {
  child: "a child",
  young: "a young",
  adult: "an adult",
  elder: "an elderly",
};
const GENDER_WORDS: Record<VoiceProfile["gender"], string> = { female: "woman", male: "man", unknown: "person" };

const DEFAULT_VOICE = "Kore";
const DEFAULT_TONE = "a warm local storyteller sharing a personal memory";

export interface MatchedVoice {
  voice: string;
  tone: string;
  /** False when the storyteller's voice hasn't been analysed. */
  matched: boolean;
}

export function matchVoice(profile: VoiceProfile | null | undefined): MatchedVoice {
  if (!profile) return { voice: DEFAULT_VOICE, tone: DEFAULT_TONE, matched: false };
  const voice = VOICES[profile.gender][profile.age] ?? DEFAULT_VOICE;
  const who = profile.age === "child" ? "a child" : `${AGE_WORDS[profile.age]} ${GENDER_WORDS[profile.gender]}`;
  const manner = profile.tone ? `, with a ${profile.tone} voice` : "";
  return { voice, tone: `${who} telling their own memory${manner}, at a ${profile.pace} pace`, matched: true };
}

/** Cache key for a community story in one language (voice, tone and text all change the audio). */
export const storyVoiceKey = (storyId: string, lang: LangCode, voice: string, tone: string, text: string) =>
  `story:${storyId}|${voice}|${lang}|${hash(`${tone}|${text}`)}`;

/** Cache key for a heritage or AI story narration. */
export const narrationVoiceKey = (voice: string, lang: LangCode, text: string) => `${voice}|${lang}|${hash(text)}`;
