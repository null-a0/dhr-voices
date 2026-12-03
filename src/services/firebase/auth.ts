// The signed-in user, as a small external store React can subscribe to.
// Visitors never need to sign in: only adding or liking stories does.
import { ADMIN_EMAILS, DEMO_MODE } from "@/config/app";
import { LOCAL_KEYS, readJson, remove, writeJson } from "@/lib/local-store";
import type { User } from "@/types";
import { connectFirebase } from "./client";

export interface AuthState {
  user: User | null;
  /** False until the first sign-in state is known. */
  ready: boolean;
}

const DEMO_USER: User = { uid: "demo-user", name: "Demo user", email: "demo@local", photo: null };

let state: AuthState = { user: null, ready: false };
const listeners = new Set<() => void>();

function setState(next: AuthState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const authStore = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const currentUser = () => state.user;

export function isAdminUser(user: User | null): boolean {
  if (!user) return false;
  if (DEMO_MODE) return true;
  const email = (user.email ?? "").toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin.toLowerCase() === email);
}

let started = false;

/** Starts following the sign-in state. Safe to call more than once. */
export async function startAuth(): Promise<void> {
  if (started) return;
  started = true;

  if (DEMO_MODE) {
    setState({ user: readJson<User>(LOCAL_KEYS.demoUser), ready: true });
    return;
  }

  const fb = await connectFirebase();
  if (!fb) return;
  const { getRedirectResult, onAuthStateChanged } = fb.sdk.auth;
  getRedirectResult(fb.auth).catch(() => {});
  onAuthStateChanged(fb.auth, (firebaseUser) => {
    const user: User | null = firebaseUser
      ? {
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || "Friend",
          email: firebaseUser.email,
          photo: firebaseUser.photoURL,
        }
      : null;
    setState({ user, ready: true });
  });
}

export async function signIn(): Promise<void> {
  if (DEMO_MODE) {
    writeJson(LOCAL_KEYS.demoUser, DEMO_USER);
    setState({ user: DEMO_USER, ready: true });
    return;
  }

  const fb = await connectFirebase();
  if (!fb) return;
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = fb.sdk.auth;
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(fb.auth, provider);
  } catch (error) {
    // Phones often block popups: fall back to a full-page redirect.
    const popupBlocked = String((error as { code?: string }).code).includes("popup");
    if (!popupBlocked) throw error;
    await signInWithRedirect(fb.auth, provider);
  }
}

export async function signOut(): Promise<void> {
  if (DEMO_MODE) {
    remove(LOCAL_KEYS.demoUser);
    setState({ user: null, ready: true });
    return;
  }
  const fb = await connectFirebase();
  if (fb) await fb.sdk.auth.signOut(fb.auth);
}
