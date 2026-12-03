// A recorded story → text, its language, and how the voice sounds (to pick a similar AI voice for
// its translations). The voice profile comes from the same request as the transcript.
import type { Part } from "firebase/ai";
import { z } from "zod";
import { isLang } from "@/config/app";
import { baseMime } from "@/lib/encoding";
import type { LangCode, MediaData, VoiceProfile } from "@/types";
import { generateText, parseJsonReply } from "./client";

const VOICE_FORMAT = `"voice": {"gender": "female" | "male" | "unknown", "age": "child" | "young" | "adult" | "elder", "pace": "slow" | "medium" | "fast", "tone": "at most 6 words describing how the voice sounds, e.g. warm, gentle and nostalgic"}`;

const voiceSchema = z.object({
  gender: z.enum(["female", "male", "unknown"]).catch("unknown"),
  age: z.enum(["child", "young", "adult", "elder"]).catch("adult"),
  pace: z.enum(["slow", "medium", "fast"]).catch("medium"),
  tone: z
    .unknown()
    .transform((tone) =>
      String(tone ?? "")
        .toLowerCase()
        .replace(/[^a-z ,-]/g, "")
        .trim()
        .slice(0, 60)
    ),
});
const replySchema = z.object({
  lang: z.unknown().optional(),
  text: z.unknown().optional(),
  voice: voiceSchema.nullish().catch(null),
});

const audioPart = (audio: MediaData): Part => ({
  type: "inlineData",
  inlineData: { mimeType: baseMime(audio.mime), data: audio.data },
});

export interface Transcript {
  lang: LangCode;
  text: string;
  voice: VoiceProfile | null;
}

export async function transcribe(audio: MediaData): Promise<Transcript> {
  const prompt = `This is a recorded personal story about the Darjeeling Himalayan Railway or Darjeeling. The speaker may use English, Hindi, Nepali or Bengali, possibly mixed.
Transcribe it faithfully in the language spoken, using the correct script (Devanagari for Hindi/Nepali, Bengali script for Bengali). Remove only filler sounds like "umm".
Also describe how the speaker's voice sounds (not who they are).
Return ONLY JSON: {"lang": "en" | "hi" | "ne" | "bn", "text": "...", ${VOICE_FORMAT}} where lang is the main language spoken.`;
  const reply = await generateText([audioPart(audio), { type: "text", text: prompt }], { json: true, maxTokens: 4000 });
  const parsed = replySchema.parse(parseJsonReply(reply));
  return {
    lang: isLang(parsed.lang) ? parsed.lang : "en",
    text: String(parsed.text ?? "").trim(),
    voice: parsed.voice ?? null,
  };
}

/** Only the voice profile (for a recording the visitor typed out themselves). */
export async function detectVoice(audio: MediaData): Promise<VoiceProfile | null> {
  const prompt = `Describe how the speaker's voice in this recording sounds (not who they are). Return ONLY JSON: {${VOICE_FORMAT}}`;
  const reply = await generateText([audioPart(audio), { type: "text", text: prompt }], { json: true, maxTokens: 200 });
  return replySchema.parse(parseJsonReply(reply)).voice ?? null;
}
