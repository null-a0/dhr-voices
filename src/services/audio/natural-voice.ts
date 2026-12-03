// Natural AI voice audio for any text, made ONCE and shared with every visitor.
// Lookup order: this device → Cloud Storage → Firestore cache → generate with Gemini (then saved to all).
import { sha } from "@/lib/hash";
import { singleFlight, sleep } from "@/lib/async";
import { isQuotaError } from "@/services/ai/errors";
import { type SpeechOptions, naturalSpeech, naturalVoiceAvailable, voiceRetryInSeconds } from "@/services/ai/speech";
import { fileBlobOrUrl, putFile } from "@/services/firebase/storage";
import { getSharedVoiceAudio, putSharedVoiceAudio } from "@/services/shared-cache/voice-audio";
import { getDeviceVoice, saveDeviceVoice } from "./voice-cache";

export interface VoiceJob {
  /** Cache key: voice + language + text. */
  cacheKey: string;
  text: string;
  options: SpeechOptions;
}

/** Wait for the limit to free up while the visitor waits, if it's this soon. */
const MAX_WAIT_WHILE_LISTENING_S = 20;
const BACKGROUND_GAP_MS = 8000;
/** A limit that resets later than this (e.g. a daily one) pauses background work for this visit. */
const BACKGROUND_GIVE_UP_S = 15 * 60;
const BACKGROUND_MAX_TRIES = 4;

/** How many visitors are waiting for a voice right now: background work steps aside for them. */
let visitorsWaiting = 0;

/**
 * The natural voice for a visitor who pressed play. If the free limit frees up within ~20 s we wait
 * and retry once; otherwise the error goes up (the phone voice reads) and the voice is queued to be
 * made in the background for the next listener.
 */
export async function naturalVoiceFor(job: VoiceJob): Promise<Blob | string | null> {
  visitorsWaiting++;
  try {
    return await findOrMakeVoiceWithOneRetry(job);
  } catch (error) {
    if (isQuotaError(error)) queueVoices([job]);
    throw error;
  } finally {
    visitorsWaiting--;
  }
}

async function findOrMakeVoiceWithOneRetry(job: VoiceJob) {
  try {
    return await findOrMakeVoice(job);
  } catch (error) {
    const retryIn = isQuotaError(error) ? (error.retryIn ?? 0) : 0;
    if (retryIn <= 0 || retryIn > MAX_WAIT_WHILE_LISTENING_S) throw error;
    await sleep(retryIn * 1000 + 300);
    return findOrMakeVoice(job);
  }
}

const once = singleFlight<string, Blob | string | null>();

/** The voice from the nearest cache, or made now. Concurrent requests for the same audio share one job. */
export function findOrMakeVoice(job: VoiceJob): Promise<Blob | string | null> {
  return once(job.cacheKey, async () => {
    const onDevice = await getDeviceVoice(job.cacheKey);
    if (onDevice) return onDevice;

    const storagePath = `tts/${await sha(job.cacheKey)}`;
    const inStorage = await fileBlobOrUrl(storagePath);
    if (inStorage) {
      if (inStorage instanceof Blob) await saveDeviceVoice(job.cacheKey, inStorage);
      return inStorage;
    }

    // Older audio in the Firestore cache: use it, and move it into Storage for next time.
    const inFirestore = await getSharedVoiceAudio(job.cacheKey);
    if (inFirestore) {
      await saveDeviceVoice(job.cacheKey, inFirestore);
      void putFile(storagePath, inFirestore);
      return inFirestore;
    }

    if (!naturalVoiceAvailable()) return null;
    const made = await naturalSpeech(job.text, job.options);
    await saveDeviceVoice(job.cacheKey, made);
    void shareVoice(storagePath, job.cacheKey, made);
    return made;
  });
}

/** Storage when it's set up, otherwise the Firestore cache. Runs in the background. */
async function shareVoice(storagePath: string, cacheKey: string, audio: Blob) {
  const stored = await putFile(storagePath, audio);
  if (!stored) await putSharedVoiceAudio(cacheKey, audio);
}

// ── background queue: makes and saves voices one at a time, gently, within the free limits ──
interface QueuedJob extends VoiceJob {
  tries: number;
}
const queue: QueuedJob[] = [];
let queueRunning = false;

export function queueVoices(jobs: VoiceJob[]) {
  for (const job of jobs) {
    if (job.text && !queue.some((queued) => queued.cacheKey === job.cacheKey)) queue.push({ ...job, tries: 0 });
  }
  void runQueue();
}

async function runQueue() {
  if (queueRunning) return;
  queueRunning = true;
  try {
    while (queue.length && naturalVoiceAvailable()) {
      while (visitorsWaiting) await sleep(1500);

      const waitSeconds = voiceRetryInSeconds();
      if (waitSeconds > BACKGROUND_GIVE_UP_S) {
        console.warn("[voice] free limit used up for now: background voices paused");
        break;
      }
      if (waitSeconds) {
        await sleep(waitSeconds * 1000 + 500);
        continue;
      }

      const job = queue.shift()!;
      if (await getDeviceVoice(job.cacheKey)) continue;
      await makeInBackground(job);
      await sleep(BACKGROUND_GAP_MS);
    }
  } finally {
    queueRunning = false;
  }
}

async function makeInBackground(job: QueuedJob) {
  try {
    await findOrMakeVoice(job);
    console.info(`[voice] saved ${job.options.lang} voice in the background`);
  } catch (error) {
    job.tries++;
    if (isQuotaError(error) && job.tries < BACKGROUND_MAX_TRIES) queue.unshift(job);
    else console.warn("[voice] background voice not made", (error as Error)?.message ?? error);
  }
}
