// tts/{sha} = { mime, size, chunks, createdAt } and tts/{sha}/chunks/{i} = { d: Bytes }
// Natural-voice audio shared through Firestore when Cloud Storage isn't available.
// Split into chunks because a Firestore document holds at most 1 MB.
import type { Bytes } from "firebase/firestore";
import { sha } from "@/lib/hash";
import { firestore } from "@/services/firebase/client";
import { cachedRead, cachedWrite } from "./guard";

const COLLECTION = "tts";
const CHUNK_BYTES = 900_000;
const MAX_CHUNKS = 40; // ≈ 7 minutes of 24 kHz WAV
const READ_TIMEOUT_MS = 24_000;

interface AudioIndex {
  chunks: number;
  mime?: string;
}

export function getSharedVoiceAudio(cacheKey: string): Promise<Blob | null> {
  return cachedRead(
    "audio",
    null,
    async () => {
      const id = await sha(cacheKey);
      const { db, fs } = firestore();
      const index = await fs.getDoc(fs.doc(db, COLLECTION, id));
      if (!index.exists()) return null;

      const { chunks, mime } = index.data() as AudioIndex;
      const parts = await Promise.all(
        Array.from({ length: chunks }, (_, i) => fs.getDoc(fs.doc(db, COLLECTION, id, "chunks", String(i))))
      );
      if (parts.some((part) => !part.exists())) return null;

      const bytes = parts.map((part) => (part.data()!.d as Bytes).toUint8Array() as Uint8Array<ArrayBuffer>);
      return new Blob(bytes, { type: mime || "audio/wav" });
    },
    READ_TIMEOUT_MS
  );
}

export function putSharedVoiceAudio(cacheKey: string, blob: Blob): Promise<void> {
  if (!blob.size) return Promise.resolve();
  return cachedWrite("audio", async () => {
    const id = await sha(cacheKey);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const chunks = Math.ceil(bytes.length / CHUNK_BYTES);
    if (chunks > MAX_CHUNKS) return;

    const { db, fs } = firestore();
    const indexRef = fs.doc(db, COLLECTION, id);
    if ((await fs.getDoc(indexRef)).exists()) return; // someone already shared it

    // Pieces first, the index last: readers never see half an upload.
    for (let i = 0; i < chunks; i++) {
      const piece = bytes.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
      await fs.setDoc(fs.doc(db, COLLECTION, id, "chunks", String(i)), { d: fs.Bytes.fromUint8Array(piece) });
    }
    await fs.setDoc(indexRef, {
      mime: blob.type || "audio/wav",
      size: bytes.length,
      chunks,
      createdAt: fs.serverTimestamp(),
    });
  });
}
