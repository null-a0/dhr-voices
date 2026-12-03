// Prompt building blocks. GROUNDING: the AI only gets our verified fact list as knowledge and is told
// to use nothing else. Local traditions are passed separately and must be labelled as tradition.
import { LANGS } from "@/config/app";
import type { LangCode, Place } from "@/types";

/** "Hindi (हिन्दी script)" — tells the model both the language and the script. */
export const languageLine = (lang: LangCode) =>
  lang === "en" ? LANGS.en.label : `${LANGS[lang].label} (${LANGS[lang].native} script)`;

export function knowledgeFor(place: Place): string {
  const lines = [
    `PLACE: ${place.name}${place.alt ? ` (altitude ${place.alt} m)` : ""}`,
    "VERIFIED FACTS (the only facts you may state as true):",
    bulletList(place.facts),
  ];
  if (place.timeline.length) {
    lines.push("TIMELINE:", bulletList(place.timeline.map((event) => `${event.year}: ${event.text}`)));
  }
  if (place.folklore.length) {
    lines.push(
      'LOCAL TRADITIONS (popular beliefs, NOT verified; if used, say "people say" or "according to local tradition"):',
      bulletList(place.folklore)
    );
  }
  lines.push("BACKGROUND STORY (verified):", place.story);
  return lines.join("\n");
}

export const STORY_RULES = `Rules: Use ONLY the verified facts and background story given. Never invent dates, numbers, names, people or events.
Imagined sensory details (weather, sounds, smells, feelings) are allowed. If the narrator is a persona, do not give them a real name or claim to be a real person.
It will be read aloud: no headings, no lists, no emojis, no markdown. Short, natural spoken sentences.`;

const bulletList = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
