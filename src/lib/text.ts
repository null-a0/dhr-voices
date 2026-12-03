/**
 * Splits text into sentences: English . ! ? and the Hindi/Nepali/Bengali danda । ॥.
 * Very short fragments are joined to the sentence before them.
 */
export function splitSentences(text: string): string[] {
  const MIN_SENTENCE_CHARS = 12;
  const pieces = String(text).match(/[^.!?।॥\n]+[.!?।॥]*["'”’)]*\s*/g) ?? [text];
  const sentences: string[] = [];
  for (const piece of pieces.map((p) => p.trim()).filter(Boolean)) {
    if (sentences.length && piece.length < MIN_SENTENCE_CHARS) sentences[sentences.length - 1] += " " + piece;
    else sentences.push(piece);
  }
  return sentences;
}

/** The first sentence of a text. */
export const firstSentence = (text: string) => String(text).split(/(?<=[.!?।])\s/)[0];

/** Rough listening time at a calm storytelling pace, e.g. "45 sec" or "2 min". */
export function listeningTime(text: string): string {
  const WORDS_PER_SECOND = 2.4;
  const seconds = Math.round((text || "").split(/\s+/).length / WORDS_PER_SECOND);
  return seconds < 60 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`;
}

/** "today", "yesterday", "5 days ago". */
export function timeAgo(ms: number): string {
  if (!ms) return "just now";
  const days = (Date.now() - ms) / 86_400_000;
  if (days < 1) return "today";
  if (days < 2) return "yesterday";
  return `${Math.floor(days)} days ago`;
}

/** Initials for an avatar: "Pem Lama" → "PL". */
export function initials(name: string): string {
  const letters = String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0] ?? "");
  return letters.join("").toUpperCase() || "?";
}

export const formatMetres = (n: number) => Math.round(n).toLocaleString("en-IN");
