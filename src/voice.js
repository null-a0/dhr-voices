// Natural AI voice audio, shared by the place page and community stories.
// Cache order: this device (IndexedDB) → shared online cache (Firestore) → Gemini TTS (then cached in both).
import { ttsCacheGet, ttsCacheSet } from './store.js';
import { getCloudAudio, putCloudAudio, sha } from './cloudcache.js';
import { fileBlobOrUrl, putFile } from './files.js';
import { naturalSpeech, naturalVoiceAvailable, ttsRetryIn } from './ai.js';

export const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let listening = 0; // a visitor is waiting for a voice right now: the background queue steps aside

// A visitor pressed play. If the free limit frees up within ~20 s we wait and retry once (the loading
// spinner shows); otherwise the phone voice reads it AND the natural voice is queued, so it is made
// and saved as soon as the limit allows, for the next listener.
export async function naturalVoiceFor(ck, text, opts) {
  listening++;
  try {
    try { return await naturalBlob(ck, text, opts); }
    catch (e) {
      if (!e?.quota) throw e;
      if (e.retryIn > 0 && e.retryIn <= 20) { await sleep(e.retryIn * 1000 + 300); return await naturalBlob(ck, text, opts); }
      throw e;
    }
  } catch (e) {
    if (e?.quota) queueVoices([{ ck, text, opts }]);
    throw e;
  } finally { listening--; }
}

// ── background queue: make + save natural voices one at a time, gently, within the free limits ──
const queue = [];
let running = false;
const GAP_MS = 8000;              // pause between background requests
const GIVE_UP_AFTER_S = 15 * 60;  // limit resets later than this (e.g. daily limit): stop for this visit
export function queueVoices(jobs) {
  for (const j of jobs) if (j?.text && !queue.some((q) => q.ck === j.ck)) queue.push(j);
  runQueue();
}
async function runQueue() {
  if (running) return;
  running = true;
  try {
    while (queue.length && naturalVoiceAvailable()) {
      while (listening) await sleep(1500);                    // a visitor is waiting: they go first
      const wait = ttsRetryIn();
      if (wait > GIVE_UP_AFTER_S) { console.warn('[voice] free limit used up for now: background voices paused'); break; }
      if (wait) { await sleep(wait * 1000 + 500); continue; }
      const j = queue.shift();
      if (await ttsCacheGet(j.ck)) continue;                  // already on this device
      try {
        await naturalBlob(j.ck, j.text, j.opts);              // checks online first, then makes + saves it
        console.info(`[voice] saved ${j.opts.lang} voice in the background`);
      } catch (e) {
        // Limit reached: try this one again later (a few times at most, so we don't keep knocking all day).
        if (e?.quota && (j.tries = (j.tries || 0) + 1) < 4) queue.unshift(j);
        else console.warn('[voice] background voice not made', e?.message || e);
      }
      await sleep(GAP_MS);
    }
  } finally { running = false; }
}

// Returns a Blob, or (only when the Storage bucket's CORS isn't set) a playable URL string, or null.
const inflight = new Map(); // the same audio asked twice at once → one request
export function naturalBlob(ck, text, opts) {
  if (inflight.has(ck)) return inflight.get(ck);
  const job = (async () => {
    // 1) this device
    const cached = await ttsCacheGet(ck);
    if (cached) return cached;
    const path = `tts/${await sha(ck)}`;
    // 2) Cloud Storage: made once by anyone, shared with everyone
    const stored = await fileBlobOrUrl(path);
    if (stored) { if (stored instanceof Blob) await ttsCacheSet(ck, stored); return stored; }
    // 3) older audio in the Firestore cache: use it, and move it into Storage for next time
    const shared = await getCloudAudio(ck);
    if (shared) { await ttsCacheSet(ck, shared); putFile(path, shared); return shared; }
    // 4) nobody has it: generate it ONCE, then share it (Storage, or Firestore if Storage isn't set up)
    if (!naturalVoiceAvailable()) return null;
    const blob = await naturalSpeech(text, opts);
    if (blob) {
      await ttsCacheSet(ck, blob);
      putFile(path, blob).then((ok) => { if (!ok) putCloudAudio(ck, blob); }); // in the background
    }
    return blob;
  })().finally(() => inflight.delete(ck));
  inflight.set(ck, job);
  return job;
}

// ── a community storyteller's voice → the closest Gemini voice ──
// Gemini TTS can't copy a real person's voice; it has preset voices. We pick the one that best matches the
// speaker's gender and age, and ask it to speak with the same tone and pace. Always labelled as an AI voice.
const VOICES = {
  female: { child: 'Leda', young: 'Autonoe', adult: 'Sulafat', elder: 'Gacrux' },
  male: { child: 'Leda', young: 'Puck', adult: 'Achird', elder: 'Algenib' },
  unknown: { child: 'Leda', young: 'Zephyr', adult: 'Kore', elder: 'Gacrux' }
};
const AGE = { child: 'a child', young: 'a young', adult: 'an adult', elder: 'an elderly' };
const GENDER = { female: 'woman', male: 'man', unknown: 'person' };

export function matchVoice(v) {
  if (!v) return { voice: 'Kore', tone: 'a warm local storyteller sharing a personal memory', matched: false };
  const voice = (VOICES[v.gender] || VOICES.unknown)[v.age] || 'Kore';
  const who = v.age === 'child' ? 'a child' : `${AGE[v.age] || 'an adult'} ${GENDER[v.gender] || 'person'}`;
  const tone = `${who} telling their own memory${v.tone ? `, with a ${v.tone} voice` : ''}, at a ${v.pace || 'medium'} pace`;
  return { voice, tone, matched: true };
}

// Cache key for a community story in one language (voice + tone + text all change the audio).
export const storyAudioKey = (storyId, lang, voice, tone, text) => `story:${storyId}|${voice}|${lang}|${hash(tone + '|' + text)}`;
