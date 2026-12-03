// Natural-voice audio kept on this device (IndexedDB): generated once, then instant and offline.
import { idb } from "@/lib/idb";

export const getDeviceVoice = (cacheKey: string): Promise<Blob | null> =>
  idb
    .get<Blob>("tts", cacheKey)
    .then((blob) => blob ?? null)
    .catch(() => null);

export const saveDeviceVoice = (cacheKey: string, blob: Blob): Promise<void> =>
  idb.put("tts", cacheKey, blob).catch(() => {});
