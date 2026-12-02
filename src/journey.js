// "My journey": places explored, stories listened, saved stories, badges. Stored on this device only (no login).
import { STATIONS, SITES, PLACES } from './places.js';

const KEY = 'journey';
const load = () => { try { return { visited: {}, listened: {}, saved: [], recent: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { visited: {}, listened: {}, saved: [], recent: [] }; } };
const save = (j) => { try { localStorage.setItem(KEY, JSON.stringify(j)); } catch {} };

export const journey = () => load();

export function markVisited(id) {
  const j = load(); const isNew = !j.visited[id];
  j.visited[id] = j.visited[id] || Date.now();
  j.recent = [id, ...j.recent.filter((x) => x !== id)].slice(0, 8);
  save(j);
  return isNew ? newBadges(j, id) : [];
}
export function markListened(id) {
  const j = load(); const isNew = !j.listened[id];
  j.listened[id] = (j.listened[id] || 0) + 1; save(j);
  return isNew ? newBadges(j, id) : [];
}
// Saved items: { id, type: 'place'|'ai', placeId, title, text?, lang?, meta? }
export function toggleSaved(item) {
  const j = load(); const i = j.saved.findIndex((s) => s.id === item.id);
  if (i >= 0) j.saved.splice(i, 1); else j.saved.unshift({ ...item, at: Date.now() });
  save(j); return i < 0;
}
export const isSaved = (id) => load().saved.some((s) => s.id === id);
export function removeSaved(id) { const j = load(); j.saved = j.saved.filter((s) => s.id !== id); save(j); }

export const BADGES = [
  { id: 'first', name: 'First stop', desc: 'Explore your first place', test: (j) => Object.keys(j.visited).length >= 1 },
  { id: 'listener', name: 'Good listener', desc: 'Listen to 3 stories', test: (j) => Object.keys(j.listened).length >= 3 },
  { id: 'kurseong', name: 'Halfway up', desc: 'Reach Kurseong, the railway\'s headquarters', test: (j) => !!j.visited.kurseong },
  { id: 'summit', name: 'Summit: Ghum', desc: 'Reach Ghum, India\'s highest station', test: (j) => !!j.visited.ghum },
  { id: 'sights', name: 'Darjeeling wanderer', desc: 'Explore 5 Darjeeling sights', test: (j) => SITES.filter((s) => j.visited[s.id]).length >= 5 },
  { id: 'explorer', name: 'Heritage explorer', desc: 'Explore 10 places', test: (j) => Object.keys(j.visited).length >= 10 },
  { id: 'line', name: 'Whole line', desc: 'Explore all 14 stops from New Jalpaiguri to Darjeeling', test: (j) => STATIONS.every((s) => j.visited[s.id]) },
  { id: 'all', name: 'Keeper of voices', desc: 'Explore all 25 places', test: (j) => PLACES.every((p) => j.visited[p.id]) }
];
const earnedSet = () => { try { return new Set(JSON.parse(localStorage.getItem('badges') || '[]')); } catch { return new Set(); } };
function newBadges(j) {
  const have = earnedSet(); const fresh = BADGES.filter((b) => !have.has(b.id) && b.test(j));
  fresh.forEach((b) => have.add(b.id));
  try { localStorage.setItem('badges', JSON.stringify([...have])); } catch {}
  return fresh;
}
export const earned = () => { const j = load(); return BADGES.map((b) => ({ ...b, got: b.test(j) })); };

// Story of the day: a different place every day.
export function storyOfTheDay() {
  const day = Math.floor(Date.now() / 864e5);
  return PLACES[(day * 7) % PLACES.length];
}
