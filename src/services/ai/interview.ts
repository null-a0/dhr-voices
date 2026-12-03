// Interview helper: questions a volunteer can ask a railway worker, tea garden worker or local
// while recording them, so their real memories get collected, not just facts we already know.
import { ROLES } from "@/config/app";
import type { LangCode, Place } from "@/types";
import { aiAvailable, generateText } from "./client";
import { languageLine } from "./prompts";

const QUESTION_COUNT = 6;
const MAX_TOKENS = 700;

/** Questions that work for anyone, in English, for when the AI can't be reached. */
const OFFLINE_QUESTIONS: Record<string, string[]> = {
  worker: [
    "How did you first come to work on the toy train?",
    "What did a normal working day look like for you?",
    "What was the hardest day you remember on the line?",
    "Which part of the route do you love most, and why?",
    "What has changed on the railway since you started?",
    "What do you want young people to know about this railway?",
  ],
  tea: [
    "When did you start working in the tea garden?",
    "What does a day of plucking tea feel like?",
    "What songs, sayings or festivals belong to the tea gardens?",
    "Do you remember the toy train passing the gardens? What did it mean to you?",
    "What has changed in the tea gardens over the years?",
    "What should visitors understand about the people who grow Darjeeling tea?",
  ],
  default: [
    "What is your earliest memory of the toy train?",
    "What was this place like when you were young?",
    "Is there a story your family tells about this place?",
    "What festivals or traditions happen here?",
    "What has changed here, and what do you miss?",
    "What would you like visitors to know about this place?",
  ],
};

export function offlineQuestions(role: string): string[] {
  return OFFLINE_QUESTIONS[role] ?? OFFLINE_QUESTIONS.default;
}

export interface InterviewRequest {
  place: Place | null;
  /** Free-text name when the storyteller is adding a new place. */
  placeName?: string;
  role: string;
  lang: LangCode;
}

/** Interview questions in `lang`. Falls back to the built-in English list when the AI is not available. */
export async function interviewQuestions(
  req: InterviewRequest
): Promise<{ questions: string[]; ai: boolean }> {
  if (!aiAvailable())
    return { questions: offlineQuestions(req.role), ai: false };
  const who = ROLES[req.role] ?? "local person";
  const where = req.place
    ? `${req.place.name}. What we already know about it: ${req.place.facts.join("; ")}.`
    : req.placeName || "a place near the Darjeeling Himalayan Railway";
  const prompt = `You help volunteers record oral histories for the Darjeeling Himalayan Railway (the toy train), a UNESCO World Heritage Site.
The volunteer is about to interview a ${who} about ${where}
Write ${QUESTION_COUNT} short, warm, open questions in ${languageLine(req.lang)} that draw out PERSONAL memories, feelings, daily life, traditions and change over time.
Do not ask about facts we already know. Do not assume anything about the person's life. One question per item, under 20 words each, simple spoken words.
Reply with JSON only: {"questions": ["...", "..."]}`;
  try {
    const reply = await generateText(prompt, {
      json: true,
      lite: true,
      maxTokens: MAX_TOKENS,
    });
    const parsed: unknown = JSON.parse(reply);
    const list = (parsed as { questions?: unknown }).questions;
    const questions = Array.isArray(list)
      ? list.filter(
          (q): q is string => typeof q === "string" && q.trim() !== ""
        )
      : [];
    if (questions.length)
      return { questions: questions.slice(0, QUESTION_COUNT), ai: true };
  } catch (error) {
    console.warn("[interview] AI questions failed", error);
  }
  return { questions: offlineQuestions(req.role), ai: false };
}
