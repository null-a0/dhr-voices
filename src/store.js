// Community stories + heritage translations.
// Firestore when configured; IndexedDB (this browser only) in DEMO_MODE.
import { DEMO_MODE } from './config.js';
import { fb, getUser } from './firebase.js';
import { getAutoHeritage } from './cloudcache.js';
import { setCommunityPlaces } from './places.js';
import { putFile, removeFile } from './files.js';

const b64ToBlob = (b64, mime) => { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: mime }); };

/* Story shape:
  { id, placeId, name, role, lang, text, translations:{en,hi,ne,bn}, hasAudio, audioMime,
    status:'pending'|'approved'|'rejected'|'hidden', likes, uid, createdAt(ms) }
  Audio lives separately in audio/{id} = { data: base64, mime } so lists stay light. */

// ── tiny IndexedDB key-value store (demo mode + local caches) ──
const idb = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('dhr-voices', 3);
    r.onupgradeneeded = () => { for (const n of ['stories', 'audio', 'kv', 'tts', 'media', 'places']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (store, mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode); const s = t.objectStore(store); const req = fn(s);
      t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
    });
  };
  return {
    get: (s, k) => tx(s, 'readonly', (st) => st.get(k)),
    set: (s, k, v) => tx(s, 'readwrite', (st) => st.put(v, k)),
    del: (s, k) => tx(s, 'readwrite', (st) => st.delete(k)),
    all: (s) => tx(s, 'readonly', (st) => st.getAll())
  };
})();

// Natural-voice audio cache (Blob per text+voice): generated once, then instant and offline.
export const ttsCacheGet = (key) => idb.get('tts', key).catch(() => null);
export const ttsCacheSet = (key, blob) => idb.set('tts', key, blob).catch(() => {});

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const toMs = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t || 0);
const norm = (id, d) => ({ id, ...d, createdAt: toMs(d.createdAt), likes: d.likes || 0, translations: d.translations || {} });

// ── likes remembered on this device (Firestore is the real source of truth) ──
const likedKey = () => 'liked:' + (getUser()?.uid || 'anon');
export const myLikes = () => { try { return new Set(JSON.parse(localStorage.getItem(likedKey()) || '[]')); } catch { return new Set(); } };
const saveLikes = (set) => { try { localStorage.setItem(likedKey(), JSON.stringify([...set])); } catch {} };

// ── reads ──
export async function listStories(status = 'approved') {
  if (DEMO_MODE) {
    const all = (await idb.all('stories')) || [];
    return all.filter((s) => s.status === status).sort((a, b) => b.createdAt - a.createdAt);
  }
  const { collection, query, where, getDocs } = fb.mod.fs;
  const snap = await getDocs(query(collection(fb.db, 'stories'), where('status', '==', status)));
  return snap.docs.map((d) => norm(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getPhoto(id) {
  if (DEMO_MODE) return idb.get('media', id);
  const { doc, getDoc } = fb.mod.fs;
  const snap = await getDoc(doc(fb.db, 'media', id));
  return snap.exists() ? snap.data() : null;
}

export async function getAudio(id) {
  if (DEMO_MODE) return idb.get('audio', id);
  const { doc, getDoc } = fb.mod.fs;
  const snap = await getDoc(doc(fb.db, 'audio', id));
  return snap.exists() ? snap.data() : null;
}

// ── writes ──
export async function addStory(story, audio /* {data, mime} | null */, photo /* {data, mime} | null */) {
  const user = getUser();
  if (!user) throw new Error('Please sign in first.');
  const base = {
    placeId: story.placeId, name: story.name.slice(0, 60), role: story.role, lang: story.lang,
    text: story.text.slice(0, 5000), translations: story.translations || {},
    hasAudio: !!audio, audioMime: audio?.mime || null, voice: story.voice || null, hasPhoto: !!photo, status: 'pending', likes: 0, uid: user.uid
  };
  if (DEMO_MODE) {
    const id = uid();
    await idb.set('stories', id, { id, ...base, createdAt: Date.now() });
    if (audio) await idb.set('audio', id, audio);
    if (photo) await idb.set('media', id, photo);
    return id;
  }
  const { collection, doc, setDoc, serverTimestamp } = fb.mod.fs;
  const ref = doc(collection(fb.db, 'stories'));
  // Audio first, so an approved story never points at missing audio.
  // The real voice goes to Cloud Storage; if Storage isn't set up, to Firestore as before.
  let audioPath = null;
  if (audio) {
    const path = `recordings/${user.uid}/${ref.id}`;
    if (await putFile(path, b64ToBlob(audio.data, audio.mime.split(';')[0]), { storyId: ref.id })) audioPath = path;
    else await setDoc(doc(fb.db, 'audio', ref.id), { data: audio.data, mime: audio.mime, uid: user.uid });
  }
  if (photo) await setDoc(doc(fb.db, 'media', ref.id), { data: photo.data, mime: photo.mime, uid: user.uid });
  await setDoc(ref, { ...base, audioPath, createdAt: serverTimestamp() });
  return ref.id;
}

// Admin: change status, fix text, save translations.
export async function updateStory(id, fields) {
  if (DEMO_MODE) {
    const s = await idb.get('stories', id); if (!s) return;
    await idb.set('stories', id, { ...s, ...fields });
    return;
  }
  const { doc, updateDoc } = fb.mod.fs;
  await updateDoc(doc(fb.db, 'stories', id), fields);
}

export async function deleteStory(id, audioPath = null) {
  if (DEMO_MODE) { await idb.del('stories', id); await idb.del('audio', id); await idb.del('media', id); return; }
  const { doc, deleteDoc } = fb.mod.fs;
  await deleteDoc(doc(fb.db, 'stories', id));
  if (audioPath) await removeFile(audioPath);
  try { await deleteDoc(doc(fb.db, 'audio', id)); } catch {}
  try { await deleteDoc(doc(fb.db, 'media', id)); } catch {}
}

// Like / unlike. One like per Google account (enforced by firestore.rules).
export async function toggleLike(story) {
  const user = getUser();
  if (!user) throw new Error('Please sign in to like stories.');
  const liked = myLikes();
  if (DEMO_MODE) {
    const s = await idb.get('stories', story.id);
    const was = liked.has(story.id);
    s.likes = Math.max(0, (s.likes || 0) + (was ? -1 : 1));
    was ? liked.delete(story.id) : liked.add(story.id);
    await idb.set('stories', story.id, s); saveLikes(liked);
    return { liked: !was, likes: s.likes };
  }
  const { doc, runTransaction, increment, serverTimestamp } = fb.mod.fs;
  const sRef = doc(fb.db, 'stories', story.id);
  const lRef = doc(fb.db, 'stories', story.id, 'likes', user.uid);
  const res = await runTransaction(fb.db, async (t) => {
    const [l, s] = await Promise.all([t.get(lRef), t.get(sRef)]);
    const cur = s.data()?.likes || 0;
    if (l.exists()) { t.delete(lRef); t.update(sRef, { likes: increment(-1) }); return { liked: false, likes: Math.max(0, cur - 1) }; }
    t.set(lRef, { at: serverTimestamp() }); t.update(sRef, { likes: increment(1) }); return { liked: true, likes: cur + 1 };
  });
  res.liked ? liked.add(story.id) : liked.delete(story.id);
  saveLikes(liked);
  return res;
}

// ── community places: proposed with a story, public once the admin approves ──
/* places/{c-slug-xxxx} = { name, description, lang, translations:{en,hi,ne,bn}, lat, lng,
   status:'pending'|'approved'|'rejected', uid, createdAt } */
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'place';
const PLACES_KEY = 'communityPlaces';

// Approved places → the app's place list. The device copy shows them instantly (and offline).
export async function loadCommunityPlaces() {
  try { setCommunityPlaces(JSON.parse(localStorage.getItem(PLACES_KEY) || '[]')); } catch {}
  try {
    let list;
    if (DEMO_MODE) list = ((await idb.all('places')) || []).filter((p) => p.status === 'approved');
    else {
      if (!fb.db) return;
      const { collection, query, where, getDocs } = fb.mod.fs;
      const snap = await getDocs(query(collection(fb.db, 'places'), where('status', '==', 'approved')));
      list = snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
    }
    setCommunityPlaces(list);
    localStorage.setItem(PLACES_KEY, JSON.stringify(list));
  } catch (e) { console.warn('community places', e); }
}

export async function addPlace({ name, description, lang, translations, lat, lng }) {
  const user = getUser();
  if (!user) throw new Error('Please sign in first.');
  const id = `c-${slug(name)}-${Math.random().toString(36).slice(2, 6)}`;
  const data = {
    name: name.slice(0, 80), description: description.slice(0, 1500), lang, translations: translations || {},
    lat: typeof lat === 'number' ? lat : null, lng: typeof lng === 'number' ? lng : null, status: 'pending', uid: user.uid
  };
  if (DEMO_MODE) { await idb.set('places', id, { id, ...data, createdAt: Date.now() }); return id; }
  const { doc, setDoc, serverTimestamp } = fb.mod.fs;
  await setDoc(doc(fb.db, 'places', id), { ...data, createdAt: serverTimestamp() });
  return id;
}

// Admin: every proposed place (any status), by id.
export async function listPlacesAdmin() {
  if (DEMO_MODE) { const all = (await idb.all('places')) || []; return Object.fromEntries(all.map((p) => [p.id, p])); }
  const { collection, getDocs } = fb.mod.fs;
  const snap = await getDocs(collection(fb.db, 'places'));
  return Object.fromEntries(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));
}

export async function updatePlace(id, fields) {
  if (DEMO_MODE) { const p = await idb.get('places', id); if (p) await idb.set('places', id, { ...p, ...fields }); }
  else { const { doc, updateDoc } = fb.mod.fs; await updateDoc(doc(fb.db, 'places', id), fields); }
  if (fields.status) await loadCommunityPlaces();
}

// ── likes for heritage stories and shared AI stories ──
// likes/{target} = { count }, likes/{target}/users/{uid} = one like per Google account (firestore.rules).
// target: "heritage_<placeId>" or "ai_<storyKey>_<text hash>" (a new AI version starts again at 0).
export async function getTargetLikes(target) {
  const user = getUser();
  if (DEMO_MODE) return { count: (await idb.get('kv', 'likes:' + target)) || 0, liked: myLikes().has(target) };
  const { doc, getDoc } = fb.mod.fs;
  const [t, u] = await Promise.all([
    getDoc(doc(fb.db, 'likes', target)),
    user ? getDoc(doc(fb.db, 'likes', target, 'users', user.uid)) : null
  ]);
  return { count: t.data()?.count || 0, liked: !!u?.exists() };
}

export async function toggleTargetLike(target) {
  const user = getUser();
  if (!user) throw new Error('Please sign in to like stories.');
  const liked = myLikes();
  if (DEMO_MODE) {
    const was = liked.has(target);
    const count = Math.max(0, ((await idb.get('kv', 'likes:' + target)) || 0) + (was ? -1 : 1));
    await idb.set('kv', 'likes:' + target, count);
    was ? liked.delete(target) : liked.add(target); saveLikes(liked);
    return { liked: !was, count };
  }
  const { doc, runTransaction, serverTimestamp } = fb.mod.fs;
  const tRef = doc(fb.db, 'likes', target);
  const uRef = doc(fb.db, 'likes', target, 'users', user.uid);
  const res = await runTransaction(fb.db, async (t) => {
    const [u, s] = await Promise.all([t.get(uRef), t.get(tRef)]);
    const cur = s.data()?.count || 0;
    if (u.exists()) { t.delete(uRef); t.set(tRef, { count: cur - 1 }); return { liked: false, count: cur - 1 }; }
    t.set(uRef, { at: serverTimestamp() }); t.set(tRef, { count: cur + 1 }); return { liked: true, count: cur + 1 };
  });
  res.liked ? liked.add(target) : liked.delete(target);
  saveLikes(liked);
  return res;
}

// ── heritage story translations (prepared once by the admin, then work offline) ──
let heritageCache = null;
export async function getHeritageTranslations() {
  if (heritageCache) return heritageCache;
  let out = {};
  try { const r = await fetch('/data/heritage-translations.json'); if (r.ok) out = await r.json(); } catch {}
  try {
    if (DEMO_MODE) {
      const local = await idb.get('kv', 'heritage'); if (local) out = merge(out, local);
    } else {
      const { collection, getDocs } = fb.mod.fs;
      // Visitor-made translations first, so the admin's checked ones win.
      out = merge(out, await getAutoHeritage());
      const snap = await getDocs(collection(fb.db, 'heritage'));
      const fromDb = {}; snap.forEach((d) => { fromDb[d.id] = d.data(); });
      out = merge(out, fromDb);
    }
  } catch {}
  if (DEMO_MODE || fb.db) heritageCache = out; // don't cache before Firebase is ready
  return out;
}
// Remember a visitor-made translation for this session (it is shared online separately).
export function rememberHeritage(placeId, lang, text) {
  if (heritageCache) heritageCache[placeId] = { ...(heritageCache[placeId] || {}), [lang]: text };
}
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = { ...(a[k] || {}), ...b[k] }; return o; };

export async function saveHeritageTranslation(placeId, lang, text) {
  heritageCache = heritageCache || {};
  heritageCache[placeId] = { ...(heritageCache[placeId] || {}), [lang]: text };
  if (DEMO_MODE) { await idb.set('kv', 'heritage', heritageCache); return; }
  const { doc, setDoc } = fb.mod.fs;
  await setDoc(doc(fb.db, 'heritage', placeId), { [lang]: text }, { merge: true });
}
