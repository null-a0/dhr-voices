// Text generation with Gemini through Firebase AI Logic.
// Each model has its OWN free limit: when one says "limit reached" it rests and the next one is tried.
// Simple jobs (translations) go to the "lite" model first, keeping the main model's limit for
// stories and the guide.
import type { GenerateContentRequest, Part } from "firebase/ai";
import { DEMO_MODE, MODELS } from "@/config/app";
import { errorMessage } from "@/lib/async";
import { firebase } from "@/services/firebase/client";
import { aiErrorKind, retryDelayMs } from "./errors";

export type AiRequest = string | Part[] | GenerateContentRequest;

export interface GenerateOptions {
  /** Ask for a JSON reply (lower temperature). */
  json?: boolean;
  maxTokens?: number;
  /** Stream the text: called with everything received so far. */
  onText?: (textSoFar: string) => void;
  systemInstruction?: string;
  /** A simple job: prefer the lite model. */
  lite?: boolean;
}

const RESTING_AFTER_UNAVAILABLE_MS = 6 * 3600_000;

/** model → time (ms) it may be used again */
const restingUntil: Record<string, number> = {};
let lastWorkingModel: string | null = null;

export const aiAvailable = () => !DEMO_MODE && firebase() !== null && navigator.onLine;
export const lastTextModel = () => lastWorkingModel;

function modelOrder(lite: boolean): string[] {
  const isLite = (model: string) => /lite/.test(model);
  let order = MODELS;
  if (lite) order = [...MODELS.filter(isLite), ...MODELS.filter((m) => !isLite(m))];
  else if (lastWorkingModel) order = [lastWorkingModel, ...MODELS.filter((m) => m !== lastWorkingModel)];
  return order.filter((model) => (restingUntil[model] ?? 0) <= Date.now());
}

export async function generateText(request: AiRequest, options: GenerateOptions = {}): Promise<string> {
  const fb = firebase();
  if (!aiAvailable() || !fb) throw new Error("AI offline");

  const { json = false, maxTokens = 1200, onText, systemInstruction, lite = false } = options;
  const models = modelOrder(lite);
  if (!models.length) throw new Error("429 quota: all text models are resting, retry in a minute");

  let lastError: unknown;
  for (const name of models) {
    try {
      const model = fb.sdk.ai.getGenerativeModel(fb.ai, {
        model: name,
        ...(systemInstruction ? { systemInstruction } : {}),
        generationConfig: {
          maxOutputTokens: maxTokens,
          temperature: json ? 0.2 : 0.8,
          ...(json ? { responseMimeType: "application/json" } : {}),
        },
      });
      const text = onText ? await streamText(model, request, onText) : (await model.generateContent(request)).response.text();
      if (!lite) lastWorkingModel = name;
      return text.trim();
    } catch (error) {
      lastError = error;
      const kind = aiErrorKind(error);
      console.warn(`[ai] ${name}: ${kind} →`, errorMessage(error).slice(0, 200));
      if (kind === "limit") restingUntil[name] = Date.now() + retryDelayMs(error);
      else if (kind === "unavailable" || kind === "billing") restingUntil[name] = Date.now() + RESTING_AFTER_UNAVAILABLE_MS;
      else break; // App Check, network, bad request…: another model won't help
    }
  }
  throw lastError ?? new Error("AI failed");
}

type TextModel = ReturnType<NonNullable<ReturnType<typeof firebase>>["sdk"]["ai"]["getGenerativeModel"]>;

async function streamText(model: TextModel, request: AiRequest, onText: (text: string) => void): Promise<string> {
  const result = await model.generateContentStream(request);
  let text = "";
  for await (const chunk of result.stream) {
    text += chunk.text();
    onText(text);
  }
  return text;
}

/** Parses a JSON reply, tolerating a ```json fence around it. */
export function parseJsonReply(reply: string): unknown {
  const unfenced = reply.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  return JSON.parse(unfenced);
}
