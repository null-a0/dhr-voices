// "My journey": places explored, stories listened to, saved items and badges.
// Stored on this device only, so visitors never need to sign in.
import { PLACES, SITES, STATIONS } from "@/data/places";
import { LOCAL_KEYS, readJson, writeJson } from "@/lib/local-store";
import type { LangCode } from "@/types";

export interface SavedItem {
  id: string;
  type: "place" | "ai";
  placeId: string;
  title: string;
  text?: string;
  lang?: LangCode;
  at?: number;
}

export interface Journey {
  /** placeId → first visit (epoch ms) */
  visited: Record<string, number>;
  /** placeId → times listened */
  listened: Record<string, number>;
  saved: SavedItem[];
  /** Most recent first. */
  recent: string[];
}

export interface Badge {
  id: string;
  name: string;
  desc: string;
  test: (journey: Journey) => boolean;
}

const RECENT_LIMIT = 8;
const EMPTY: Journey = { visited: {}, listened: {}, saved: [], recent: [] };

export const BADGES: Badge[] = [
  { id: "first", name: "First stop", desc: "Explore your first place", test: (j) => Object.keys(j.visited).length >= 1 },
  { id: "listener", name: "Good listener", desc: "Listen to 3 stories", test: (j) => Object.keys(j.listened).length >= 3 },
  { id: "kurseong", name: "Halfway up", desc: "Reach Kurseong, the railway's headquarters", test: (j) => !!j.visited.kurseong },
  { id: "summit", name: "Summit: Ghum", desc: "Reach Ghum, India's highest station", test: (j) => !!j.visited.ghum },
  { id: "sights", name: "Darjeeling wanderer", desc: "Explore 5 Darjeeling sights", test: (j) => SITES.filter((s) => j.visited[s.id]).length >= 5 },
  { id: "explorer", name: "Heritage explorer", desc: "Explore 10 places", test: (j) => Object.keys(j.visited).length >= 10 },
  { id: "line", name: "Whole line", desc: "Explore all 14 stops from New Jalpaiguri to Darjeeling", test: (j) => STATIONS.every((s) => j.visited[s.id]) },
  { id: "all", name: "Keeper of voices", desc: "Explore all 25 places", test: (j) => PLACES.every((p) => j.visited[p.id]) },
];

// ── store ──
let snapshot: Journey | null = null;
const listeners = new Set<() => void>();

function read(): Journey {
  snapshot ??= { ...EMPTY, ...readJson<Partial<Journey>>(LOCAL_KEYS.journey) };
  return snapshot;
}

function write(next: Journey) {
  snapshot = next;
  writeJson(LOCAL_KEYS.journey, next);
  listeners.forEach((listener) => listener());
}

export const journeyStore = {
  get: read,
  getServer: (): Journey => EMPTY,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

// ── badges ──
function newlyEarned(journey: Journey): Badge[] {
  const have = new Set(readJson<string[]>(LOCAL_KEYS.badges) ?? []);
  const fresh = BADGES.filter((badge) => !have.has(badge.id) && badge.test(journey));
  if (fresh.length) writeJson(LOCAL_KEYS.badges, [...have, ...fresh.map((badge) => badge.id)]);
  return fresh;
}

export const badgesWithProgress = (journey: Journey) => BADGES.map((badge) => ({ ...badge, earned: badge.test(journey) }));

// ── updates (each returns the badges this action just earned) ──
export function markVisited(placeId: string): Badge[] {
  const current = read();
  const isNew = !current.visited[placeId];
  const next: Journey = {
    ...current,
    visited: isNew ? { ...current.visited, [placeId]: Date.now() } : current.visited,
    recent: [placeId, ...current.recent.filter((id) => id !== placeId)].slice(0, RECENT_LIMIT),
  };
  write(next);
  return isNew ? newlyEarned(next) : [];
}

export function markListened(placeId: string): Badge[] {
  const current = read();
  const isNew = !current.listened[placeId];
  const next: Journey = { ...current, listened: { ...current.listened, [placeId]: (current.listened[placeId] ?? 0) + 1 } };
  write(next);
  return isNew ? newlyEarned(next) : [];
}

/** Saves or un-saves an item. Returns true when it is now saved. */
export function toggleSaved(item: SavedItem): boolean {
  const current = read();
  const wasSaved = current.saved.some((saved) => saved.id === item.id);
  const saved = wasSaved
    ? current.saved.filter((s) => s.id !== item.id)
    : [{ ...item, at: Date.now() }, ...current.saved];
  write({ ...current, saved });
  return !wasSaved;
}

export const isSaved = (journey: Journey, id: string) => journey.saved.some((saved) => saved.id === id);

export function removeSaved(id: string) {
  const current = read();
  write({ ...current, saved: current.saved.filter((saved) => saved.id !== id) });
}

/** A different place every day. */
export function storyOfTheDay() {
  const day = Math.floor(Date.now() / 86_400_000);
  return PLACES[(day * 7) % PLACES.length];
}
