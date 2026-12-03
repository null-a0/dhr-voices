// The guide (or the story's narrator, in character) answers questions about the story being heard.
import { NARRATORS } from "@/config/app";
import { FAQ, PLACES } from "@/data/places";
import type { ChatTurn, LangCode, NarratorKey, Place } from "@/types";
import { generateText } from "./client";
import { knowledgeFor, languageLine } from "./prompts";

export type GuideMode = "guide" | "character";

export interface GuideQuestion {
  place: Place;
  lang: LangCode;
  /** The story the visitor is listening to. */
  story?: string;
  history: ChatTurn[];
  question: string;
  mode: GuideMode;
  narrator: NarratorKey;
}

const HISTORY_TURNS = 8;
const ANSWER_TOKENS = 600;

export function askGuide(q: GuideQuestion, onText?: (text: string) => void): Promise<string> {
  const contents = [...q.history.slice(-HISTORY_TURNS), { role: "user" as const, text: q.question }].map((turn) => ({
    role: turn.role,
    parts: [{ type: "text" as const, text: turn.text }],
  }));
  return generateText({ contents }, { onText, maxTokens: ANSWER_TOKENS, systemInstruction: guideInstructions(q) });
}

function guideInstructions({ place, lang, story, mode, narrator }: GuideQuestion): string {
  const persona =
    mode === "character"
      ? `You ARE the narrator of the story: ${NARRATORS[narrator].desc}. Stay in character, speak in first person, warmly. You are an imagined persona, not a real person: if asked, say so kindly.`
      : "You are a friendly, knowledgeable guide for the Darjeeling Himalayan Railway (the toy train) and Darjeeling.";
  const otherPlaces = PLACES.map((p) => `• ${p.name}: ${p.facts.join("; ")}`).join("\n");
  return `${persona}
Answer in ${languageLine(lang)}, in at most 90 words, unless asked to explain more.
Use ONLY the knowledge below. If something is not in it, say honestly that you don't know and suggest asking a local guide or the DHR museum at Ghum. Never make up facts.
If you mention a local tradition, say it is a tradition, not proven history.
"Explain simply" means: very simple words, like for a 10-year-old. "Tell me more" means: share more verified details related to the current story.

CURRENT PLACE:
${knowledgeFor(place)}

STORY THE VISITOR IS LISTENING TO:
"""${story || place.story}"""

OTHER PLACES ON THE LINE:
${otherPlaces}`;
}

/** A built-in answer for when the AI can't be reached. */
export function offlineAnswer(question: string, place?: Place): string {
  const q = question.toLowerCase();
  if (place && /simpl|easy|explain/.test(q)) {
    return `In short: ${place.story.split(". ").slice(0, 2).join(". ")}.`;
  }
  if (place?.facts.length && /more|fact|interesting/.test(q)) {
    return `Here are some facts about ${place.name}: ${place.facts.slice(0, 3).join(". ")}.`;
  }
  const best = FAQ.map((entry) => ({ entry, score: entry.q.filter((keyword) => q.includes(keyword)).length }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)[0];
  return (
    best?.entry.a ??
    "I can only answer basic questions offline. Try asking about the loops, zig-zags, Ghum, the steam engines, tea or Kanchenjunga."
  );
}
