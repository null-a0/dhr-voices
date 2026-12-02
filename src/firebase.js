// Firebase setup: Auth (Google), Firestore (with offline cache), App Check, Gemini (AI Logic).
// In DEMO_MODE nothing here is loaded and a fake local user is used instead.
import { firebaseConfig, RECAPTCHA_SITE_KEY, ADMIN_EMAILS, DEMO_MODE } from './config.js';

export const fb = { app: null, auth: null, db: null, ai: null, mod: {} };
let currentUser = null;
const listeners = new Set();

export const getUser = () => currentUser;
export const isAdmin = () => !!currentUser && (DEMO_MODE || ADMIN_EMAILS.map((e) => e.toLowerCase()).includes((currentUser.email || '').toLowerCase()));
export const onUser = (fn) => { listeners.add(fn); fn(currentUser); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn(currentUser));

export async function initFirebase() {
  if (DEMO_MODE) {
    try { const saved = JSON.parse(localStorage.getItem('demoUser') || 'null'); currentUser = saved; } catch { currentUser = null; }
    emit();
    return;
  }
  const [{ initializeApp }, authMod, fsMod, acMod, aiMod] = await Promise.all([
    import('firebase/app'), import('firebase/auth'), import('firebase/firestore'), import('firebase/app-check'), import('firebase/ai')
  ]);
  fb.mod = { auth: authMod, fs: fsMod, ai: aiMod };
  fb.app = initializeApp(firebaseConfig);

  // App Check protects Gemini from abuse. On localhost a debug token is printed in the console (README step 6).
  if (RECAPTCHA_SITE_KEY && RECAPTCHA_SITE_KEY !== 'PASTE_HERE') {
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    acMod.initializeAppCheck(fb.app, { provider: new acMod.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
  }

  // Firestore keeps a copy on the phone, so stories you have seen still work offline.
  try {
    fb.db = fsMod.initializeFirestore(fb.app, { localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() }) });
  } catch {
    fb.db = fsMod.getFirestore(fb.app);
  }

  fb.ai = aiMod.getAI(fb.app, { backend: new aiMod.GoogleAIBackend() });

  fb.auth = authMod.getAuth(fb.app);
  authMod.getRedirectResult(fb.auth).catch(() => {});
  authMod.onAuthStateChanged(fb.auth, (u) => {
    currentUser = u ? { uid: u.uid, name: u.displayName || 'Friend', email: u.email, photo: u.photoURL } : null;
    emit();
  });
}

export async function signIn() {
  if (DEMO_MODE) {
    currentUser = { uid: 'demo-user', name: 'Demo user', email: 'demo@local', photo: null };
    localStorage.setItem('demoUser', JSON.stringify(currentUser));
    emit();
    return;
  }
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = fb.mod.auth;
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(fb.auth, provider);
  } catch (e) {
    // Popups are often blocked on phones: fall back to a full-page redirect.
    if (String(e.code).includes('popup')) await signInWithRedirect(fb.auth, provider);
    else throw e;
  }
}

export async function signOut() {
  if (DEMO_MODE) { currentUser = null; localStorage.removeItem('demoUser'); emit(); return; }
  await fb.mod.auth.signOut(fb.auth);
}
