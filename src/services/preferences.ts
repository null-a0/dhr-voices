// What the visitor chose, kept on the device: the language to listen in, text size, voice, AI options.
// The app's buttons stay in English; only narration and story text follow the listening language.
import { NATURAL_VOICE, isLang } from "@/config/app";
import { LOCAL_KEYS, readJson, readString, writeJson, writeString } from "@/lib/local-store";
import type { AiOpts, LangCode } from "@/types";

export const TEXT_SIZES = [1, 1.15, 1.3] as const;
export type VoiceMode = "natural" | "phone";

export interface Preferences {
  listenLang: LangCode;
  /** Index into TEXT_SIZES. */
  textSize: number;
  voiceMode: VoiceMode;
  aiOptions: AiOpts;
}

export const DEFAULT_AI_OPTIONS: AiOpts = { narrator: "driver", style: "cinematic", length: "short", audience: "tourists" };

const DEFAULTS: Preferences = { listenLang: "en", textSize: 0, voiceMode: "natural", aiOptions: DEFAULT_AI_OPTIONS };

let snapshot: Preferences | null = null;
const listeners = new Set<() => void>();

function load(): Preferences {
  const lang = readString(LOCAL_KEYS.listenLang, "en");
  const size = Number(readString(LOCAL_KEYS.textSize, "0"));
  return {
    listenLang: isLang(lang) ? lang : "en",
    textSize: size >= 0 && size < TEXT_SIZES.length ? size : 0,
    voiceMode: readString(LOCAL_KEYS.voiceMode, "natural") === "phone" ? "phone" : "natural",
    aiOptions: { ...DEFAULT_AI_OPTIONS, ...readJson<Partial<AiOpts>>(LOCAL_KEYS.aiOptions) },
  };
}

function update(patch: Partial<Preferences>) {
  snapshot = { ...preferencesStore.get(), ...patch };
  listeners.forEach((listener) => listener());
}

export const preferencesStore = {
  get: (): Preferences => (snapshot ??= load()),
  getServer: (): Preferences => DEFAULTS,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function setListenLang(lang: LangCode) {
  writeString(LOCAL_KEYS.listenLang, lang);
  update({ listenLang: lang });
}

/** Steps to the next text size and returns it as a percentage. */
export function cycleTextSize(): number {
  const next = (preferencesStore.get().textSize + 1) % TEXT_SIZES.length;
  writeString(LOCAL_KEYS.textSize, String(next));
  update({ textSize: next });
  return Math.round(TEXT_SIZES[next] * 100);
}

export function setVoiceMode(mode: VoiceMode) {
  writeString(LOCAL_KEYS.voiceMode, mode);
  update({ voiceMode: mode });
}

export function setAiOptions(options: AiOpts) {
  writeJson(LOCAL_KEYS.aiOptions, options);
  update({ aiOptions: options });
}

/** The natural AI voice, unless the visitor picked the phone voice (or it is switched off). */
export const wantsNaturalVoice = () => NATURAL_VOICE && preferencesStore.get().voiceMode === "natural";
