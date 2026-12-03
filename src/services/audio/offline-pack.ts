// OFFLINE PACK: makes the natural voice for chosen places BEFORE anyone presses play, saves it on this
// device (plays with no internet) and shares it with every visitor. Used by "Save for offline" on a
// place page and by the admin's stage-ready audio panel.
import { LANG_CODES } from "@/config/app";
import { type ArchiveVoice, archiveVoicesFor } from "@/data/archive-voices";
import { sleep } from "@/lib/async";
import { LOCAL_KEYS, readJson, writeJson } from "@/lib/local-store";
import { aiAvailable } from "@/services/ai/client";
import { isQuotaError } from "@/services/ai/errors";
import { naturalVoiceAvailable } from "@/services/ai/speech";
import { translateOne } from "@/services/ai/translate";
import {
  type ResolvedText,
  heritageTextIn,
  savedHeritageText,
} from "@/services/places/heritage-translations";
import { DEFAULT_AI_OPTIONS } from "@/services/preferences";
import { narrationVoiceJob } from "@/services/stories/narration";
import type { LangCode, Place } from "@/types";
import { type VoiceJob, findOrMakeVoice } from "./natural-voice";
import { getDeviceVoice } from "./voice-cache";
import { narrationVoiceKey } from "./voice-match";

// ── archive quotes: one fixed voice, and translations kept on the device so the audio matches ──
export const ARCHIVE_VOICE = "Charon";
export const ARCHIVE_TONE =
  "a witty, warm older storyteller remembering a wonderful journey";

export function archiveVoiceJob(lang: LangCode, text: string): VoiceJob {
  return {
    cacheKey: narrationVoiceKey(ARCHIVE_VOICE, lang, text),
    text,
    options: { lang, voice: ARCHIVE_VOICE, tone: ARCHIVE_TONE },
  };
}

const translating = new Map<string, Promise<string>>();

/** The quote in `lang` if it is already on this device (the original, or a saved translation), else null. */
export function savedArchiveText(
  voice: ArchiveVoice,
  lang: LangCode
): string | null {
  return lang === "en"
    ? voice.text
    : readJson<string>(LOCAL_KEYS.archiveTranslation(voice.id, lang));
}

/** The quote in `lang`: the exact original in English, otherwise one AI translation kept on this device. */
export function archiveTextIn(
  voice: ArchiveVoice,
  lang: LangCode
): Promise<string> {
  const saved = savedArchiveText(voice, lang);
  if (saved) return Promise.resolve(saved);
  const key = LOCAL_KEYS.archiveTranslation(voice.id, lang);
  let pending = translating.get(key);
  if (!pending) {
    pending = translateOne(voice.text, "en", lang).then((text) => {
      writeJson(key, text);
      return text;
    });
    pending.catch(() => {}).finally(() => translating.delete(key));
    translating.set(key, pending);
  }
  return pending;
}

// ── the pack ──
const heritageJob = (place: Place, text: ResolvedText) =>
  narrationVoiceJob(
    { place, mode: "heritage", options: DEFAULT_AI_OPTIONS },
    text
  );

export interface PackItem {
  label: string;
  /** Resolves the text (translating if needed) and returns the voice job. */
  job: () => Promise<VoiceJob>;
  /** The voice job if its text is already available without AI, else null. */
  peek: () => Promise<VoiceJob | null>;
}

export interface PackOptions {
  langs?: LangCode[];
  /** Include the "Voices from the archive" quotes. */
  archive?: boolean;
}

/** Everything to prepare, most important first: each place's story in English, then other languages, then quotes. */
export function packItems(
  places: Place[],
  { langs = [...LANG_CODES], archive = true }: PackOptions = {}
): PackItem[] {
  const ordered = [...langs].sort((a, b) =>
    a === "en" ? -1 : b === "en" ? 1 : 0
  );
  const items: PackItem[] = [];
  for (const lang of ordered) {
    for (const place of places) {
      items.push({
        label: `${place.name} story · ${lang}`,
        job: async () => heritageJob(place, await heritageTextIn(place, lang)),
        peek: async () => {
          const text = await savedHeritageText(place, lang).catch(() => null);
          return text ? heritageJob(place, { text, lang }) : null;
        },
      });
    }
  }
  if (archive) {
    const quotes = [
      ...new Map(
        places
          .flatMap((place) => archiveVoicesFor(place.id))
          .map((q) => [q.id, q])
      ).values(),
    ];
    for (const lang of ordered) {
      for (const quote of quotes) {
        items.push({
          label: `${quote.author} quote · ${lang}`,
          job: async () =>
            archiveVoiceJob(lang, await archiveTextIn(quote, lang)),
          peek: async () => {
            const text = savedArchiveText(quote, lang);
            return text ? archiveVoiceJob(lang, text) : null;
          },
        });
      }
    }
  }
  return items;
}

export type ItemResult = "ready" | "saved" | "online-only" | "failed";

export interface PackProgress {
  done: number;
  total: number;
  /** What is happening now, in plain words. */
  message: string;
  counts: Record<ItemResult, number>;
}

/** Longest wait for the free limit to free up before giving up for now. */
const MAX_LIMIT_WAIT_S = 70;
const GAP_MS = 1500;

/**
 * Prepares every item, one at a time, gently within the free limits. Stops early (and says so) when
 * the daily limit is used up or `signal` is aborted. Already-saved items cost nothing.
 */
export async function preparePack(
  items: PackItem[],
  onProgress: (progress: PackProgress) => void,
  signal?: AbortSignal
): Promise<PackProgress> {
  const progress: PackProgress = {
    done: 0,
    total: items.length,
    message: "",
    counts: { ready: 0, saved: 0, "online-only": 0, failed: 0 },
  };
  const report = (message: string) =>
    onProgress({ ...progress, counts: { ...progress.counts }, message });

  for (const item of items) {
    if (signal?.aborted) {
      report("Stopped. What's saved stays saved.");
      return progress;
    }
    report(`Preparing ${item.label}…`);
    let result: ItemResult = "failed";
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const job = await item.job();
        if (await getDeviceVoice(job.cacheKey)) {
          result = "ready";
          break;
        }
        if (!aiAvailable()) throw new Error("offline");
        const audio = await findOrMakeVoice(job);
        result =
          audio instanceof Blob ? "saved" : audio ? "online-only" : "failed";
        if (result === "saved") await sleep(GAP_MS);
        break;
      } catch (error) {
        const wait = isQuotaError(error) ? (error.retryIn ?? 60) : 0;
        if (wait && wait <= MAX_LIMIT_WAIT_S && attempt < 2) {
          report(
            `Free voice limit reached: waiting ${Math.ceil(wait)} s, then continuing…`
          );
          await sleep(wait * 1000 + 500);
          continue;
        }
        if (isQuotaError(error) || !naturalVoiceAvailable()) {
          progress.counts.failed += items.length - progress.done;
          progress.done = items.length;
          report(
            isQuotaError(error)
              ? "The free voice limit is used up for now. What's saved stays saved; run this again later to finish."
              : "Natural voice isn't available (offline or switched off). What's saved stays saved."
          );
          return progress;
        }
        console.warn(`[offline-pack] ${item.label}`, error);
        break;
      }
    }
    progress.counts[result]++;
    progress.done++;
  }
  report("Done.");
  return progress;
}

/** How many items are already saved on this device. Makes no AI calls: untranslated text counts as not saved. */
export async function countSaved(items: PackItem[]): Promise<number> {
  let saved = 0;
  for (const item of items) {
    const job = await item.peek();
    if (job && (await getDeviceVoice(job.cacheKey))) saved++;
  }
  return saved;
}
