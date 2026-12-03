import { AUDIENCES, LENGTHS, NARRATORS, STYLES } from "@/config/app";
import type { AiOpts, LangCode, Place } from "@/types";
import { generateText } from "./client";
import { STORY_RULES, knowledgeFor, languageLine } from "./prompts";

export interface StoryRequest extends AiOpts {
  place: Place;
  lang: LangCode;
}

const CONTINUATION_TOKENS = 900;

/** A new spoken heritage story told by the chosen narrator. */
export function generateStory(request: StoryRequest, onText?: (text: string) => void): Promise<string> {
  const { place, lang } = request;
  const length = LENGTHS[request.length];
  const prompt = `Write a spoken heritage story about ${place.name}, told in first person by ${NARRATORS[request.narrator].desc}.
Style: ${STYLES[request.style].how}. Audience: ${AUDIENCES[request.audience].how}. Length: ${length.words} words.
Write it in ${languageLine(lang)}.
${STORY_RULES}

${knowledgeFor(place)}`;
  return generateText(prompt, { onText, maxTokens: length.tokens });
}

/** "What happened next?": the next part of the same story. */
export function continueStory(request: StoryRequest & { story: string }, onText?: (text: string) => void): Promise<string> {
  const { place, lang, story } = request;
  const prompt = `Here is a spoken heritage story about ${place.name}, told by ${NARRATORS[request.narrator].desc}:
"""${story}"""
Continue it with the next part (120-180 words), same narrator, same style (${STYLES[request.style].how}), same audience (${AUDIENCES[request.audience].how}), in ${languageLine(lang)}.
Move to a new moment or another verified fact; do not repeat what was already said. Return only the continuation.
${STORY_RULES}

${knowledgeFor(place)}`;
  return generateText(prompt, { onText, maxTokens: CONTINUATION_TOKENS });
}
