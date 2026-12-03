// localStorage helpers that never throw: storage can be full, blocked (private mode) or absent (prerender).

export function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Only a cache: losing it is fine.
  }
}

export function readString(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Preferences are best-effort.
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to do.
  }
}

/** Keys the app keeps on the device, in one place. */
export const LOCAL_KEYS = {
  listenLang: "listenLang",
  textSize: "textSize",
  voiceMode: "voiceMode",
  speed: "speed",
  aiOptions: "aiOpts",
  demoUser: "demoUser",
  communityPlaces: "communityPlaces",
  journey: "journey",
  badges: "badges",
  likedBy: (uid: string) => `liked:${uid}`,
  aiStory: (key: string) => `ai:${key}`,
  heritageTranslation: (placeId: string, lang: string) =>
    `htr:${placeId}:${lang}`,
  archiveTranslation: (quoteId: string, lang: string) =>
    `atr:${quoteId}:${lang}`,
  guideAnswer: (key: string) => `ga:${key}`,
} as const;
