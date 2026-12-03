// Which stories this account has liked, remembered on the device so cards show the state without
// a request per story. The database stays the source of truth for counts.
import { LOCAL_KEYS, readJson, writeJson } from "@/lib/local-store";

const keyFor = (uid: string | null) => LOCAL_KEYS.likedBy(uid ?? "anon");

export const likedOnDevice = (uid: string | null): Set<string> => new Set(readJson<string[]>(keyFor(uid)) ?? []);

export function rememberLike(uid: string, storyId: string, liked: boolean) {
  const set = likedOnDevice(uid);
  if (liked) set.add(storyId);
  else set.delete(storyId);
  writeJson(keyFor(uid), [...set]);
}
