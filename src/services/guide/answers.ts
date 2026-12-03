// Saved answers to the suggested questions. A suggested question is answered without the chat
// history, so one answer fits every visitor: it is cached on the device and shared online,
// per place, story, language and who answers (guide or narrator).
import { hash } from "@/lib/hash";
import { LOCAL_KEYS, readJson, writeJson } from "@/lib/local-store";
import { getSharedAnswer, getSharedAnswers, putSharedAnswer } from "@/services/shared-cache/guide-answers";
import type { GuideMode } from "@/services/ai/guide";
import type { LangCode, NarratorKey } from "@/types";

export const SUGGESTIONS = [
  "Explain this simply",
  "Tell me more",
  "Why was this railway built?",
  "What was life like for railway workers?",
  "Tell me an interesting fact",
];

/** Re-check an empty prefix this long after it came back empty. */
const EMPTY_RETRY_MS = 60_000;

const normalise = (question: string) => question.toLowerCase().replace(/[\s?.!।]+$/u, "").trim();

export const suggestionIndex = (question: string) => SUGGESTIONS.findIndex((s) => normalise(s) === normalise(question));

export interface AnswerScope {
  placeId: string;
  mode: GuideMode;
  /** The narrator in character mode. */
  narrator: NarratorKey;
  lang: LangCode;
  /** The story being heard (answers depend on it). */
  story: string;
}

export function answerPrefix(scope: AnswerScope) {
  const who = scope.mode === "character" ? scope.narrator : "guide";
  return [scope.placeId, scope.mode, who, scope.lang, ""].join("_");
}

export const answerKey = (scope: AnswerScope, suggestion: number) =>
  `${answerPrefix(scope)}q${suggestion}_${hash(scope.story)}`;

const prefetches = new Map<string, Promise<Record<string, string>>>();

/**
 * Fetches every saved answer for this place/mode/language in one request before anyone taps, so a
 * suggested question answers instantly. Reads only: nothing is generated here.
 */
export function prefetchAnswers(scope: AnswerScope) {
  const prefix = answerPrefix(scope);
  if (prefetches.has(prefix)) return;
  const job = getSharedAnswers(prefix).then((answers) => {
    for (const [key, answer] of Object.entries(answers)) writeJson(LOCAL_KEYS.guideAnswer(key), answer);
    if (!Object.keys(answers).length) setTimeout(() => prefetches.delete(prefix), EMPTY_RETRY_MS);
    return answers;
  });
  prefetches.set(prefix, job);
}

/** A saved answer: this device → the prefetched set → the shared cache. */
export async function savedAnswer(scope: AnswerScope, key: string): Promise<string | null> {
  const local = readJson<string>(LOCAL_KEYS.guideAnswer(key));
  if (local) return local;

  const prefetched = prefetches.get(answerPrefix(scope));
  if (prefetched) {
    const answers = await prefetched;
    if (answers[key]) return remember(key, answers[key]);
    if (Object.keys(answers).length) return null; // the set was loaded and doesn't have it
  }
  const shared = await getSharedAnswer(key);
  return shared ? remember(key, shared) : null;
}

function remember(key: string, answer: string) {
  writeJson(LOCAL_KEYS.guideAnswer(key), answer);
  return answer;
}

/** Saves a new answer on the device and for every visitor. */
export function saveAnswer(key: string, answer: string) {
  remember(key, answer);
  void putSharedAnswer(key, answer);
}
