import { z } from "zod";
import { LANGS, LANG_CODES } from "@/config/app";
import type { ByLang, LangCode } from "@/types";
import { generateText, parseJsonReply } from "./client";
import { languageLine } from "./prompts";

const translationsReply = z.record(z.string(), z.unknown());

/**
 * Translates `text` into every other language in ONE request (cheaper than one per language).
 * Returns the original plus every translation that came back.
 */
export async function translateAll(text: string, fromLang: LangCode): Promise<ByLang> {
  const targets = LANG_CODES.filter((lang) => lang !== fromLang);
  const prompt = `Translate the story below from ${LANGS[fromLang].label} into: ${targets.map((l) => `${l} = ${LANGS[l].label}`).join(", ")}.
Keep the speaker's voice and meaning. Keep place names recognisable. Natural spoken language, no notes.
Return ONLY JSON like {${targets.map((l) => `"${l}": "..."`).join(", ")}}.

STORY:
${text}`;
  // Devanagari and Bengali need more tokens than English, and newer models spend tokens on hidden
  // "thinking": leave generous room (only the tokens actually used are counted).
  const maxTokens = Math.min(32_000, Math.max(16_000, Math.ceil(text.length * 4)));
  const reply = translationsReply.parse(parseJsonReply(await generateText(prompt, { json: true, maxTokens, lite: true })));

  const result: ByLang = { [fromLang]: text };
  for (const lang of targets) {
    const translated = reply[lang];
    if (typeof translated === "string" && translated.trim()) result[lang] = translated.trim();
  }
  return result;
}

/** Backup for a single language (a smaller request). */
export async function translateOne(text: string, fromLang: LangCode, toLang: LangCode): Promise<string> {
  const prompt = `Translate this spoken story from ${LANGS[fromLang].label} into ${languageLine(toLang)}. Keep place names recognisable and keep the same sentences in the same order. Return only the translation.\n\n${text}`;
  const maxTokens = Math.min(16_000, Math.max(8_000, Math.ceil(text.length * 3)));
  return (await generateText(prompt, { maxTokens, lite: true })).trim();
}
