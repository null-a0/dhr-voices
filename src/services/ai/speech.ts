// Natural voice: Gemini text-to-speech → playable audio.
// Each voice model has its OWN free limit. When one says "too many requests" we note how long it asked
// us to wait and try the next; only when all are resting do we give up with a quota error.
import { LANGS, NATURAL_VOICE, TTS_MODELS } from "@/config/app";
import { errorMessage } from "@/lib/async";
import { firebase } from "@/services/firebase/client";
import type { LangCode } from "@/types";
import { aiAvailable, generateText, lastTextModel } from "./client";
import { type AiErrorKind, type VoiceError, aiErrorKind, retryDelayMs, voiceLimitError } from "./errors";
import { toPlayableAudio } from "./wav";

export interface SpeechOptions {
  lang: LangCode;
  /** Gemini prebuilt voice name, e.g. "Kore". */
  voice: string;
  /** How it should sound, e.g. "a warm, gentle elderly woman". */
  tone?: string;
}

const RESTING_AFTER_UNAVAILABLE_MS = 6 * 3600_000;
const ONE_HOUR_MS = 3600_000;

const restingUntil: Record<string, number> = {};
let lastWorkingModel: string | null = null;
/** Set when no voice model is usable today: stop trying for this visit. */
let disabledForVisit = false;

export const naturalVoiceAvailable = () => NATURAL_VOICE && aiAvailable() && !disabledForVisit;

/** Seconds until some voice model may be used again (0 = one is available now). */
export function voiceRetryInSeconds(): number {
  const now = Date.now();
  const waits = TTS_MODELS.map((model) => Math.max(0, (restingUntil[model] ?? 0) - now));
  return Math.ceil(Math.min(...waits) / 1000);
}

function voiceModel(name: string, voiceName: string) {
  const fb = firebase();
  if (!fb) throw new Error("AI offline");
  return fb.sdk.ai.getGenerativeModel(fb.ai, {
    model: name,
    // No languageCode: the voice models detect the language from the text, and they reject codes they
    // don't list (e.g. ne-NP). The prompt names the language instead.
    generationConfig: {
      responseModalities: ["AUDIO" as never],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
    },
  });
}

type ModelResponse = Awaited<ReturnType<ReturnType<typeof voiceModel>["generateContent"]>>["response"];

function audioFrom(response: ModelResponse): { data: string; mimeType: string } | null {
  const fromHelper = response.inlineDataParts?.()?.[0]?.inlineData;
  if (fromHelper?.data) return fromHelper;
  const part = response.candidates?.[0]?.content?.parts?.find((p) => "inlineData" in p);
  return part && "inlineData" in part ? part.inlineData : null;
}

function readAloudPrompt(text: string, { lang, tone }: SpeechOptions): string {
  const { label, native } = LANGS[lang];
  const languageName = lang === "en" ? label : `${label} (${native})`;
  const manner = tone ? `, as ${tone}` : "";
  return `Read the following aloud in ${languageName}${manner}, at a relaxed storytelling pace, with natural ${label} pronunciation:\n\n${text}`;
}

function modelOrder(): string[] {
  const order = lastWorkingModel ? [lastWorkingModel, ...TTS_MODELS.filter((m) => m !== lastWorkingModel)] : TTS_MODELS;
  return order.filter((model) => (restingUntil[model] ?? 0) <= Date.now());
}

export async function naturalSpeech(text: string, options: SpeechOptions): Promise<Blob> {
  if (!naturalVoiceAvailable()) throw new Error("Natural voice unavailable");
  const models = modelOrder();
  if (!models.length) throw voiceLimitError(voiceRetryInSeconds());

  let lastError: unknown;
  let limitReached = false;
  for (const name of models) {
    try {
      const { response } = await voiceModel(name, options.voice).generateContent(readAloudPrompt(text, options));
      const audio = audioFrom(response);
      if (!audio?.data) throw new Error("No audio returned");
      lastWorkingModel = name;
      return toPlayableAudio(audio.data, audio.mimeType);
    } catch (error) {
      lastError = error;
      const kind = aiErrorKind(error);
      console.warn(`[voice] ${name}: ${kind} →`, errorMessage(error).slice(0, 300));
      if (kind === "limit") {
        restingUntil[name] = Date.now() + retryDelayMs(error);
        limitReached = true;
      } else if (kind === "billing" || kind === "unavailable") {
        restingUntil[name] = Date.now() + RESTING_AFTER_UNAVAILABLE_MS;
      } else if (kind === "appcheck") {
        break; // every model fails the same way
      }
    }
  }

  if (TTS_MODELS.every((model) => (restingUntil[model] ?? 0) > Date.now() + ONE_HOUR_MS)) {
    disabledForVisit = true;
  }
  if (limitReached) throw voiceLimitError(voiceRetryInSeconds(), lastError);

  const failure = (lastError instanceof Error ? lastError : new Error("Voice failed")) as VoiceError;
  failure.kind = aiErrorKind(lastError);
  throw failure;
}

// ── admin: "Voice & AI check" ────────────────────────────────

export interface ModelCheck {
  model: string;
  ok: boolean;
  kind: AiErrorKind | "ok";
  detail: string;
}

const HINDI_SAMPLE = "नमस्ते, दार्जिलिंग में आपका स्वागत है।";
const cleanDetail = (error: unknown) => errorMessage(error).replace(/https?:\/\/\S+/g, "").slice(0, 260);
const passed = (model: string): ModelCheck => ({ model, ok: true, kind: "ok", detail: "Working" });
const failedCheck = (model: string, error: unknown): ModelCheck => ({
  model,
  ok: false,
  kind: aiErrorKind(error),
  detail: cleanDetail(error),
});

/** Asks every model for one tiny reply and reports what happened (one request per model). */
export async function checkModels(): Promise<ModelCheck[]> {
  if (!aiAvailable()) {
    return TTS_MODELS.map((model) => ({ model, ok: false, kind: "other", detail: "AI not available (offline or demo mode)" }));
  }
  const results: ModelCheck[] = [];

  try {
    await generateText("Reply with the single word OK.", { maxTokens: 10 });
    results.push(passed(`${lastTextModel()} (text: stories, translations, guide)`));
  } catch (error) {
    results.push(failedCheck("Text models (stories, translations, guide)", error));
  }

  for (const name of TTS_MODELS) {
    try {
      const { response } = await voiceModel(name, "Kore").generateContent("Say: Hi");
      if (!audioFrom(response)) {
        results.push({ model: name, ok: false, kind: "other", detail: "No audio returned" });
        continue;
      }
      results.push(passed(name));
      delete restingUntil[name];
      disabledForVisit = false;
      results.push(await checkHindi(name));
    } catch (error) {
      results.push(failedCheck(name, error));
    }
  }
  return results;
}

/** The natural voice also reads Hindi, Nepali and Bengali: check a non-English line too. */
async function checkHindi(model: string): Promise<ModelCheck> {
  const label = `${model} · Hindi`;
  try {
    const audio = await naturalSpeech(HINDI_SAMPLE, { lang: "hi", voice: "Kore" });
    return audio.size ? passed(label) : { model: label, ok: false, kind: "other", detail: "No audio returned" };
  } catch (error) {
    return failedCheck(label, error);
  }
}
