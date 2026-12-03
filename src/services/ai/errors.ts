import { errorMessage } from "@/lib/async";

export type AiErrorKind = "appcheck" | "limit" | "billing" | "unavailable" | "network" | "other";

/** A natural-voice failure. `quota` = free limit reached; `retryIn` = seconds until it frees up. */
export interface VoiceError extends Error {
  quota?: boolean;
  retryIn?: number;
  kind?: AiErrorKind;
}

export function voiceLimitError(retryIn: number, cause?: unknown): VoiceError {
  return Object.assign(new Error("Natural voice limit reached for now"), { quota: true, retryIn, cause });
}

export const isQuotaError = (error: unknown): error is VoiceError => !!(error as VoiceError | null)?.quota;

/** Why an AI request failed, from the error text. */
export function aiErrorKind(error: unknown): AiErrorKind {
  const message = errorMessage(error);
  if (/app.?check|recaptcha|unauthenticated|401/i.test(message)) return "appcheck";
  if (/429|quota|exhausted|rate.?limit|too many/i.test(message)) return "limit";
  if (/billing|free tier|paid|requires.*plan/i.test(message)) return "billing";
  if (/404|not.?found|not supported|unsupported|invalid.*model|403|permission/i.test(message)) return "unavailable";
  if (/failed to fetch|networkerror|network error|offline|timed? ?out/i.test(message)) return "network";
  return "other";
}

/** How long the API asked us to wait ("retry in 23s"), in ms; one minute if it didn't say. */
export function retryDelayMs(error: unknown): number {
  const match = errorMessage(error).match(/retry(?:Delay)?["']?\s*(?:in|:)?\s*["']?(\d+(?:\.\d+)?)\s*s/i);
  return match ? Math.ceil(Number(match[1]) * 1000) : 60_000;
}

const SHORT_REASON: Record<AiErrorKind, string> = {
  appcheck: "security check failed",
  limit: "free AI limit reached, try again in a minute",
  billing: "needs billing",
  unavailable: "AI model unavailable",
  network: "network problem",
  other: "AI error",
};

/** A few words for messages like "couldn't translate (reason)". */
export const aiReason = (error: unknown) => SHORT_REASON[aiErrorKind(error)];

export const VOICE_REASON: Record<AiErrorKind, string> = {
  appcheck: "the site's security check (App Check) failed",
  limit: "the free natural-voice limit is used up for now",
  billing: "this voice model needs a billing account",
  unavailable: "the voice model isn't available to this project",
  network: "the network is unstable",
  other: "the voice service had an error",
};

/** Plain-words reason a natural voice could not be used. */
export function voiceFailReason(error: unknown): string {
  if (isQuotaError(error)) return VOICE_REASON.limit;
  return VOICE_REASON[(error as VoiceError | null)?.kind ?? aiErrorKind(error)];
}
