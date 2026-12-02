// GLOBAL CACHE (Firestore): anything Gemini makes once is shared with every visitor.
//   aiStories/{place_narrator_style_length_audience} = { placeId, opts, baseLang, textByLang:{en,hi,ne,bn}, updatedAt }
//   tts/{sha}               = { mime, size, chunks, createdAt }   natural-voice audio, split because
//   tts/{sha}/chunks/{i}    = { d: Bytes (≤ 900 kB) }             a Firestore document holds at most 1 MB
//   heritageAuto/{placeId}  = { hi, ne, bn }                       heritage translations made by visitors
// The device cache (localStorage / IndexedDB) stays the first, offline layer; this is the second.
// Every call fails quietly (returns null): the app then simply generates as before.
import { DEMO_MODE } from './config.js';
import { fb } from './firebase.js';

const CHUNK = 900_000;
const MAX_CHUNKS = 40;          // ≈ 7 min of Gemini audio (24 kHz WAV)
const TIMEOUT = 8000;           // don't keep the visitor waiting on a slow network

const on = () => !DEMO_MODE && !!fb.db && navigator.onLine;
const F = () => fb.mod.fs;
const withTimeout = (p, ms = TIMEOUT) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const warn = (what, e) => console.warn(`[cloud cache] ${what}:`, e?.code || e?.message || e);

export async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

// ── AI stories ───────────────────────────────────────────────
export const storyKey = (placeId, o) => [placeId, o.narrator, o.style, o.length, o.audience].join('_');

export async function getCloudStory(key) {
  if (!on()) return null;
  try {
    const { doc, getDoc } = F();
    const snap = await withTimeout(getDoc(doc(fb.db, 'aiStories', key)));
    const d = snap.exists() ? snap.data() : null;
    return d?.textByLang?.[d.baseLang] ? { baseLang: d.baseLang, textByLang: d.textByLang } : null;
  } catch (e) { warn('read story', e); return null; }
}

// A new story or a new version: replaces the shared one. Resolves when saved (never rejects).
export function putCloudStory(key, placeId, opts, { baseLang, textByLang }) {
  if (!on()) return Promise.resolve();
  const { doc, setDoc, serverTimestamp } = F();
  const { narrator, style, length, audience } = opts;
  return setDoc(doc(fb.db, 'aiStories', key), { placeId, opts: { narrator, style, length, audience }, baseLang, textByLang, updatedAt: serverTimestamp() })
    .catch((e) => warn('save story', e));
}

// Translations of a story ({ hi: '…', bn: '…' }): added only if the shared story is still the one they were made from.
export function addCloudTranslations(key, baseText, byLang) {
  if (!on() || !Object.keys(byLang).length) return Promise.resolve();
  const { doc, runTransaction, serverTimestamp } = F();
  const ref = doc(fb.db, 'aiStories', key);
  return runTransaction(fb.db, async (t) => {
    const snap = await t.get(ref);
    const d = snap.exists() ? snap.data() : null;
    if (!d || d.textByLang?.[d.baseLang] !== baseText) return;
    const add = {};
    for (const [l, text] of Object.entries(byLang)) if (!d.textByLang[l]) add[`textByLang.${l}`] = text;
    if (Object.keys(add).length) t.update(ref, { ...add, updatedAt: serverTimestamp() });
  }).catch((e) => warn('save translations', e));
}

// ── natural-voice audio ──────────────────────────────────────
export async function getCloudAudio(cacheKey) {
  if (!on()) return null;
  try {
    const key = await sha(cacheKey);
    const { doc, getDoc } = F();
    const m = await withTimeout(getDoc(doc(fb.db, 'tts', key)));
    if (!m.exists()) return null;
    const { chunks, mime } = m.data();
    const parts = await withTimeout(Promise.all(Array.from({ length: chunks }, (_, i) => getDoc(doc(fb.db, 'tts', key, 'chunks', String(i))))), TIMEOUT * 3);
    if (parts.some((p) => !p.exists())) return null;
    return new Blob(parts.map((p) => p.data().d.toUint8Array()), { type: mime || 'audio/wav' });
  } catch (e) { warn('read audio', e); return null; }
}

export async function putCloudAudio(cacheKey, blob) {
  if (!on() || !blob?.size) return;
  try {
    const key = await sha(cacheKey);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const n = Math.ceil(bytes.length / CHUNK);
    if (n > MAX_CHUNKS) return;
    const { doc, getDoc, setDoc, Bytes, serverTimestamp } = F();
    const ref = doc(fb.db, 'tts', key);
    if ((await getDoc(ref)).exists()) return; // someone already shared it
    // Pieces first, the index last: readers never see half an upload.
    for (let i = 0; i < n; i++) await setDoc(doc(fb.db, 'tts', key, 'chunks', String(i)), { d: Bytes.fromUint8Array(bytes.slice(i * CHUNK, (i + 1) * CHUNK)) });
    await setDoc(ref, { mime: blob.type || 'audio/wav', size: bytes.length, chunks: n, createdAt: serverTimestamp() });
  } catch (e) { warn('save audio', e); }
}

// ── answers to the suggested guide questions ─────────────────
// guideAnswers/{place_mode_narrator_lang_qN_storyhash} = { answer, createdAt }. Written once, never changed.
export async function getCloudAnswer(key) {
  if (!on()) return null;
  try {
    const { doc, getDoc } = F();
    const snap = await withTimeout(getDoc(doc(fb.db, 'guideAnswers', key)), 5000);
    return snap.exists() ? snap.data().answer || null : null;
  } catch (e) { warn('read answer', e); return null; }
}

// All saved answers whose key starts with `prefix` (one place + mode + narrator + language), in ONE request.
export async function getCloudAnswers(prefix) {
  if (!on()) return {};
  try {
    const { collection, query, where, getDocs, documentId } = F();
    const q = query(collection(fb.db, 'guideAnswers'), where(documentId(), '>=', prefix), where(documentId(), '<', prefix + ''));
    const snap = await withTimeout(getDocs(q), 6000);
    const out = {}; snap.forEach((d) => { if (d.data().answer) out[d.id] = d.data().answer; });
    return out;
  } catch (e) { warn('read answers', e); return {}; }
}

export function putCloudAnswer(key, answer) {
  if (!on() || !answer) return;
  const { doc, setDoc, serverTimestamp } = F();
  setDoc(doc(fb.db, 'guideAnswers', key), { answer: answer.slice(0, 3000), createdAt: serverTimestamp() }).catch((e) => warn('save answer', e));
}

// ── heritage translations made on the fly by visitors ────────
export async function getAutoHeritage() {
  if (!on()) return {};
  try {
    const { collection, getDocs } = F();
    const snap = await withTimeout(getDocs(collection(fb.db, 'heritageAuto')));
    const out = {}; snap.forEach((d) => { out[d.id] = d.data(); });
    return out;
  } catch (e) { warn('read heritage', e); return {}; }
}

// byLang = only the languages that were missing ({ hi, ne, bn }): existing ones are never changed.
export function putAutoHeritage(placeId, byLang) {
  if (!on() || !Object.keys(byLang).length) return;
  const { doc, setDoc } = F();
  setDoc(doc(fb.db, 'heritageAuto', placeId), byLang, { merge: true }).catch((e) => warn('save heritage', e));
}
