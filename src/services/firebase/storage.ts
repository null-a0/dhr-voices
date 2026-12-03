// Cloud Storage for audio (needs the Blaze plan and Storage turned on in the console):
//   tts/{sha}                       natural-voice audio, made once per text + voice + language
//   recordings/{uid}/{storyId}      real voice recordings of community stories
// When Storage isn't set up (or fails), every function returns null/false and callers fall back to
// the Firestore cache, so nothing breaks before, during or after the upgrade.
import type { FirebaseStorage } from "firebase/storage";
import { USE_STORAGE } from "@/config/app";
import { errorCode, errorMessage } from "@/lib/async";
import { firebase, isOnlineBackendReady } from "./client";

type StorageSdk = typeof import("firebase/storage");

let sdk: StorageSdk | null = null;
let storage: FirebaseStorage | null = null;
/** Set after a "no bucket" style error: stop trying for this visit. */
let unavailable = false;
/** Without CORS on the bucket the browser can't read the bytes, only stream the URL. */
let canReadBytes = true;

async function connect(): Promise<{ sdk: StorageSdk; storage: FirebaseStorage } | null> {
  const fb = firebase();
  if (!USE_STORAGE || unavailable || !fb || !isOnlineBackendReady()) return null;
  if (!sdk || !storage) {
    sdk = await import("firebase/storage");
    storage = sdk.getStorage(fb.app);
    storage.maxOperationRetryTime = 15_000; // don't keep a visitor waiting minutes on a bad network
    storage.maxUploadRetryTime = 60_000;
  }
  return { sdk, storage };
}

function report(action: string, error: unknown) {
  const code = errorCode(error);
  if (code === "storage/object-not-found") return;
  if (/bucket-not-found|project-not-found|storage\/unknown|no-default-bucket/i.test(code)) {
    unavailable = true;
  }
  console.warn(`[storage] ${action}:`, code || errorMessage(error));
}

/** Playable address of a file, or null if it doesn't exist. */
export async function fileUrl(path: string): Promise<string | null> {
  const s = await connect();
  if (!s) return null;
  try {
    return await s.sdk.getDownloadURL(s.sdk.ref(s.storage, path));
  } catch (error) {
    report("url", error);
    return null;
  }
}

/** The file as a Blob (so it can be kept for offline use), or just its URL when CORS isn't set up. */
export async function fileBlobOrUrl(path: string): Promise<Blob | string | null> {
  const url = await fileUrl(path);
  if (!url || !canReadBytes) return url;
  try {
    const response = await fetch(url);
    if (response.ok) return await response.blob();
  } catch {
    canReadBytes = false;
    console.warn("[storage] CORS not set on the bucket: streaming instead of caching.");
  }
  return url;
}

/** Uploads once: the rules make files write-once, so a second upload is simply refused. */
export async function putFile(path: string, blob: Blob, metadata: Record<string, string> = {}): Promise<boolean> {
  const s = await connect();
  if (!s || !blob.size) return false;
  try {
    await s.sdk.uploadBytes(s.sdk.ref(s.storage, path), blob, {
      contentType: blob.type || "audio/wav",
      customMetadata: metadata,
    });
    return true;
  } catch (error) {
    report("upload", error);
    return false;
  }
}

/** Admin only (rules): remove a file, e.g. when a story is deleted. */
export async function removeFile(path: string): Promise<boolean> {
  const s = await connect();
  if (!s) return false;
  try {
    await s.sdk.deleteObject(s.sdk.ref(s.storage, path));
    return true;
  } catch (error) {
    report("delete", error);
    return false;
  }
}
