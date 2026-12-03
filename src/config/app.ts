import type {
  AudienceKey,
  LangCode,
  LengthKey,
  NarratorKey,
  StyleKey,
} from "@/types";
import { env } from "./env";

// ─────────────────────────────────────────────────────────────
// 1) Firebase web config. The API key and app id come from the environment (see .env.example):
//    without an API key the app runs in DEMO MODE: everything works on this device only
//    (stories saved in the browser, fake login, AI replaced by offline backups).
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = {
  apiKey: env.firebaseApiKey ?? "",
  authDomain: "dhr-voices.firebaseapp.com",
  projectId: "dhr-voices",
  storageBucket: "dhr-voices.firebasestorage.app",
  messagingSenderId: "736419753398",
  appId: env.firebaseAppId ?? "",
};

// The ONLY address printed QR codes point to (the live site). It can't be changed in the app, so nobody
// can print look-alike QR codes that send visitors to another website. Change it here only if the site moves.
export const SITE_URL = "https://dhr-voices.web.app";
// QR codes the in-app scanner accepts. A code pointing anywhere else is rejected with a warning.
export const SITE_HOSTS = [
  "dhr-voices.web.app",
  "dhr-voices.firebaseapp.com",
  "localhost",
  "127.0.0.1",
];

// Cloud Storage for audio (natural voices + real recordings). Needs the Blaze plan and Storage turned on
// in the console. Off = free plan: audio is cached in Firestore. To switch on later: set true, add
// "storage": { "rules": "storage.rules" } to firebase.json, and deploy.
export const USE_STORAGE = false;

// 2) reCAPTCHA Enterprise SITE key for Firebase App Check (required for Gemini), from the environment.
export const RECAPTCHA_SITE_KEY = env.recaptchaSiteKey ?? "";

// 3) Admin Google accounts: these people can approve stories.
//    ⚠ Put the SAME emails in firestore.rules (function isAdmin).
export const ADMIN_EMAILS = ["sahabhishek2019407@gmail.com"];

// 4) Gemini models, tried in order until one works. Change if Google renames models.
export const MODELS = [
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
];

// Recording limit (seconds). Audio is stored in Firestore, which allows ~1 MB per document.
export const MAX_RECORD_SECONDS = 120;

export interface LangInfo {
  label: string;
  native: string;
  code: string;
  tts: string[];
}

export const LANGS: Record<LangCode, LangInfo> = {
  en: { label: "English", native: "English", code: "en-IN", tts: ["en-IN", "en-GB", "en-US", "en"] },
  hi: { label: "Hindi", native: "हिन्दी", code: "hi-IN", tts: ["hi-IN", "hi"] },
  // Nepali falls back to a Hindi phone voice when none is installed.
  ne: { label: "Nepali", native: "नेपाली", code: "ne-NP", tts: ["ne-NP", "ne", "hi-IN", "hi"] },
  bn: { label: "Bengali", native: "বাংলা", code: "bn-IN", tts: ["bn-IN", "bn-BD", "bn"] },
};
export const LANG_CODES = Object.keys(LANGS) as LangCode[];
export const isLang = (v: unknown): v is LangCode =>
  typeof v === "string" && v in LANGS;

export interface NarratorInfo {
  label: string;
  desc: string;
  /** Gemini natural voice name. */
  voice: string;
  tone: string;
  /** Phone-voice backup settings. */
  rate: number;
  pitch: number;
}

export const NARRATORS: Record<NarratorKey, NarratorInfo> = {
  driver: { label: "Loco driver", desc: "a retired toy-train engine driver who drove the line for decades", voice: "Charon", tone: "a deep, steady, proud older man", rate: 0.95, pitch: 0.8 },
  elder: { label: "Tea garden elder", desc: "an elderly woman who has plucked tea beside the railway all her life", voice: "Sulafat", tone: "a warm, gentle elderly woman", rate: 0.88, pitch: 1.05 },
  historian: { label: "Historian", desc: "a warm local historian giving a guided talk", voice: "Kore", tone: "a clear, engaging guide", rate: 1, pitch: 1 },
  child: { label: "Child on the train", desc: "an excited 10-year-old riding the toy train for the first time", voice: "Leda", tone: "an excited, curious child", rate: 1.05, pitch: 1.35 },
};

export const STYLES: Record<StyleKey, { label: string; how: string }> = {
  documentary: { label: "Documentary", how: "a calm, factual documentary narration with clear explanations" },
  emotional: { label: "Emotional", how: "an emotional, heartfelt story focused on people, feelings and memories" },
  cinematic: { label: "Cinematic", how: "a vivid, cinematic story with scenes, sounds and suspense, like a film opening" },
  local: { label: "Local perspective", how: "a personal, everyday local perspective, with small details of daily life in the hills" },
};

export const LENGTHS: Record<LengthKey, { label: string; words: string; tokens: number }> = {
  short: { label: "1 min", words: "120-150", tokens: 700 },
  medium: { label: "2 min", words: "250-300", tokens: 1400 },
  long: { label: "5 min immersive", words: "600-700", tokens: 3200 },
};

export const AUDIENCES: Record<AudienceKey, { label: string; how: string }> = {
  tourists: { label: "Tourists", how: "first-time visitors: friendly, clear, no jargon" },
  children: { label: "Children", how: "children aged 7-12: simple words, short sentences, a sense of wonder" },
  experts: { label: "History lovers", how: "history enthusiasts: more engineering and historical detail (still only from the facts)" },
};

// Natural AI voice (Gemini text-to-speech). If it fails or is turned off, the phone's voice is used.
// Preview TTS models can need a billing account: set NATURAL_VOICE to false to always use the phone voice.
export const NATURAL_VOICE = true;
export const TTS_MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"];
export const HERITAGE_VOICE = "Aoede";

export const DEMO_MODE = !firebaseConfig.apiKey;

export const ROLES: Record<string, string> = {
  local: "Local resident",
  worker: "Railway worker",
  tea: "Tea garden worker",
  guide: "Guide / driver",
  visitor: "Visitor",
  student: "Student",
};
