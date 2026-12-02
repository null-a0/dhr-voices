// CLOUD STORAGE (needs the Blaze plan + Storage turned on in the console; see README).
//   tts/{sha}                       natural-voice audio, made ONCE per text + voice + language, shared by everyone
//   recordings/{uid}/{storyId}      real voice recordings of community stories
// If Storage isn't set up (or is down), every function returns null/false and the app quietly uses the
// Firestore cache instead, so nothing breaks before, during or after the upgrade.
import { DEMO_MODE, USE_STORAGE } from './config.js';
import { fb } from './firebase.js';

let mod = null, broken = false, corsOk = true;

async function S() {
  if (DEMO_MODE || !USE_STORAGE || broken || !fb.app || !navigator.onLine) return null;
  if (!mod) {
    mod = await import('firebase/storage');
    fb.storage = mod.getStorage(fb.app);
    fb.storage.maxOperationRetryTime = 15000; // don't keep a visitor waiting minutes on a bad network
    fb.storage.maxUploadRetryTime = 60000;
  }
  return mod;
}
const notFound = (e) => e?.code === 'storage/object-not-found';
function failed(what, e) {
  if (notFound(e)) return;
  // No bucket yet / wrong project: stop trying for this visit and use Firestore.
  if (/bucket-not-found|project-not-found|storage\/unknown|no-default-bucket/i.test(e?.code || '')) broken = true;
  console.warn(`[storage] ${what}:`, e?.code || e?.message || e);
}

export const storageAvailable = async () => !!(await S());

// Playable address of a file, or null if it doesn't exist.
export async function fileUrl(path) {
  const m = await S(); if (!m) return null;
  try { return await m.getDownloadURL(m.ref(fb.storage, path)); } catch (e) { failed('url', e); return null; }
}

// The file as a Blob (so it can be kept on the device for offline use). If the bucket's CORS isn't set up
// yet the browser can't read the bytes, so we return the URL instead: it still plays, just not offline.
export async function fileBlobOrUrl(path) {
  const url = await fileUrl(path); if (!url) return null;
  if (corsOk) {
    try { const r = await fetch(url); if (r.ok) return await r.blob(); } catch { corsOk = false; console.warn('[storage] CORS not set on the bucket: streaming instead of caching (see README).'); }
  }
  return url;
}

// Admin only (rules): remove a file, e.g. when a story is deleted.
export async function removeFile(path) {
  const m = await S(); if (!m) return false;
  try { await m.deleteObject(m.ref(fb.storage, path)); return true; } catch (e) { failed('delete', e); return false; }
}

// Upload once. Rules make files write-once, so a second upload of the same audio is simply refused.
export async function putFile(path, blob, meta = {}) {
  const m = await S(); if (!m || !blob?.size) return false;
  try {
    await m.uploadBytes(m.ref(fb.storage, path), blob, { contentType: blob.type || 'audio/wav', customMetadata: meta });
    return true;
  } catch (e) { failed('upload', e); return false; }
}
