// The phone's own text-to-speech voices (works offline, costs nothing).
import { LANGS } from "@/config/app";
import type { LangCode } from "@/types";

let voices: SpeechSynthesisVoice[] = [];
let listening = false;

export const speechSynthesisOrNull = (): SpeechSynthesis | null =>
  typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

export const phoneVoiceSupported = () => speechSynthesisOrNull() !== null;

function loadVoices() {
  const synth = speechSynthesisOrNull();
  if (!synth) return;
  voices = synth.getVoices();
  if (!listening) {
    listening = true;
    synth.addEventListener("voiceschanged", () => {
      voices = synth.getVoices();
    });
  }
}

/** The best installed voice for a language, trying the fallbacks in LANGS[lang].tts in order. */
export function phoneVoiceFor(lang: LangCode): { voice: SpeechSynthesisVoice | null; code: string } {
  if (!voices.length) loadVoices();
  for (const code of LANGS[lang].tts) {
    const wanted = code.toLowerCase();
    const exact = voices.find((v) => v.lang.toLowerCase().replace("_", "-") === wanted);
    if (exact) return { voice: exact, code };
    const sameLanguage = voices.find((v) => v.lang.toLowerCase().startsWith(wanted.split("-")[0]));
    if (sameLanguage) return { voice: sameLanguage, code: sameLanguage.lang };
  }
  return { voice: null, code: LANGS[lang].tts[0] };
}

/** True when a voice for the language itself (not a fallback language) is installed. */
export function hasPhoneVoice(lang: LangCode): boolean {
  const { voice, code } = phoneVoiceFor(lang);
  const ownLanguage = LANGS[lang].tts[0].split("-")[0];
  return voice !== null && code.toLowerCase().startsWith(ownLanguage);
}
