// The Firebase SDK is loaded on demand (it is large) and only outside demo mode.
// Everything else reads the handles through `firebase()` / `firestore()`.
import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import type { AI } from "firebase/ai";
import { DEMO_MODE, RECAPTCHA_SITE_KEY, firebaseConfig } from "@/config/app";

export type FirestoreSdk = typeof import("firebase/firestore");
export type AuthSdk = typeof import("firebase/auth");
export type AiSdk = typeof import("firebase/ai");

export interface FirebaseHandles {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  ai: AI;
  sdk: { auth: AuthSdk; firestore: FirestoreSdk; ai: AiSdk };
}

let handles: FirebaseHandles | null = null;
let connecting: Promise<FirebaseHandles | null> | null = null;

/** The connected handles, or null in demo mode / before `connectFirebase()` has finished. */
export const firebase = (): FirebaseHandles | null => handles;

/** Firestore and its SDK; throws if called before Firebase is connected. */
export function firestore(): { db: Firestore; fs: FirestoreSdk } {
  if (!handles) throw new Error("Firebase is not connected yet.");
  return { db: handles.db, fs: handles.sdk.firestore };
}

/** True when shared online data can be read or written right now. */
export const isOnlineBackendReady = () =>
  !DEMO_MODE && handles !== null && typeof navigator !== "undefined" && navigator.onLine;

/** Connects once; later calls get the same promise. Resolves to null in demo mode. */
export function connectFirebase(): Promise<FirebaseHandles | null> {
  if (DEMO_MODE) return Promise.resolve(null);
  connecting ??= connect();
  return connecting;
}

async function connect(): Promise<FirebaseHandles> {
  const [{ initializeApp }, authSdk, firestoreSdk, appCheckSdk, aiSdk] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
    import("firebase/firestore"),
    import("firebase/app-check"),
    import("firebase/ai"),
  ]);
  const app = initializeApp(firebaseConfig);

  // App Check protects Gemini from abuse. On localhost a debug token is printed in the console.
  if (RECAPTCHA_SITE_KEY) {
    if (isLocalhost()) {
      (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
    appCheckSdk.initializeAppCheck(app, {
      provider: new appCheckSdk.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  }

  handles = {
    app,
    auth: authSdk.getAuth(app),
    db: openFirestore(app, firestoreSdk),
    ai: aiSdk.getAI(app, { backend: new aiSdk.GoogleAIBackend() }),
    sdk: { auth: authSdk, firestore: firestoreSdk, ai: aiSdk },
  };
  return handles;
}

/** Firestore keeps a copy on the device, so stories already seen still work offline. */
function openFirestore(app: FirebaseApp, fs: FirestoreSdk): Firestore {
  try {
    return fs.initializeFirestore(app, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
    });
  } catch {
    return fs.getFirestore(app);
  }
}

const isLocalhost = () => ["localhost", "127.0.0.1"].includes(location.hostname);
