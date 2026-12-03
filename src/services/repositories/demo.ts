// Repositories for demo mode: everything stays in this browser (IndexedDB), no account needed.
import { idb } from "@/lib/idb";
import type { CommunityPlaceDoc, MediaData, Story } from "@/types";
import { newLocalId, newPlaceId } from "./ids";
import { isPresent, parsePlace, parseStory } from "./schemas";
import type {
  HeritageTranslations,
  LikeRepository,
  PlaceRepository,
  Repositories,
  StoryRepository,
  TranslationRepository,
} from "./types";

const HERITAGE_KEY = "heritage";
const likeCountKey = (target: string) => `likes:${target}`;
const likedSetKey = (uid: string) => `liked-by:${uid}`;

async function likedBy(uid: string): Promise<Set<string>> {
  return new Set((await idb.get<string[]>("kv", likedSetKey(uid))) ?? []);
}

/** Flips `id` in the user's liked set and returns whether it is now liked. */
async function flipLiked(uid: string, id: string): Promise<boolean> {
  const liked = await likedBy(uid);
  const nowLiked = !liked.has(id);
  if (nowLiked) liked.add(id);
  else liked.delete(id);
  await idb.put("kv", likedSetKey(uid), [...liked]);
  return nowLiked;
}

const stories: StoryRepository = {
  async list(status) {
    const all = await idb.getAll<Story>("stories");
    return all
      .map((story) => parseStory(story.id, story))
      .filter(isPresent)
      .filter((story) => story.status === status)
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  photo: async (storyId) => (await idb.get<MediaData>("media", storyId)) ?? null,
  recording: async (storyId) => (await idb.get<MediaData>("audio", storyId)) ?? null,

  async add(story, { audio, photo }, uid) {
    const id = newLocalId();
    await idb.put("stories", id, {
      id,
      ...story,
      hasAudio: !!audio,
      audioMime: audio?.mime ?? null,
      hasPhoto: !!photo,
      status: "pending",
      likes: 0,
      uid,
      createdAt: Date.now(),
    });
    if (audio) await idb.put("audio", id, audio);
    if (photo) await idb.put("media", id, photo);
    return id;
  },

  async update(storyId, fields) {
    const story = await idb.get<Story>("stories", storyId);
    if (story) await idb.put("stories", storyId, { ...story, ...fields });
  },

  async remove({ id }) {
    await Promise.all([idb.delete("stories", id), idb.delete("audio", id), idb.delete("media", id)]);
  },

  async toggleLike(storyId, uid) {
    const story = await idb.get<Story>("stories", storyId);
    if (!story) throw new Error("Story not found.");
    const liked = await flipLiked(uid, storyId);
    const likes = Math.max(0, (story.likes || 0) + (liked ? 1 : -1));
    await idb.put("stories", storyId, { ...story, likes });
    return { liked, likes };
  },
};

const places: PlaceRepository = {
  async listAll() {
    const all = await idb.getAll<CommunityPlaceDoc>("places");
    return all.map((place) => parsePlace(place.id, place)).filter(isPresent);
  },

  async listApproved() {
    return (await places.listAll()).filter((place) => place.status === "approved");
  },

  async add(place, uid) {
    const id = newPlaceId(place.name);
    await idb.put("places", id, { id, ...place, status: "pending", uid, createdAt: Date.now() });
    return id;
  },

  async update(placeId, fields) {
    const place = await idb.get<CommunityPlaceDoc>("places", placeId);
    if (place) await idb.put("places", placeId, { ...place, ...fields });
  },
};

const likes: LikeRepository = {
  async get(target, uid) {
    const count = (await idb.get<number>("kv", likeCountKey(target))) ?? 0;
    const liked = uid ? (await likedBy(uid)).has(target) : false;
    return { count, liked };
  },

  async toggle(target, uid) {
    const liked = await flipLiked(uid, target);
    const previous = (await idb.get<number>("kv", likeCountKey(target))) ?? 0;
    const count = Math.max(0, previous + (liked ? 1 : -1));
    await idb.put("kv", likeCountKey(target), count);
    return { liked, count };
  },
};

const translations: TranslationRepository = {
  list: async () => (await idb.get<HeritageTranslations>("kv", HERITAGE_KEY)) ?? {},

  async save(placeId, lang, text) {
    const all = await translations.list();
    all[placeId] = { ...all[placeId], [lang]: text };
    await idb.put("kv", HERITAGE_KEY, all);
  },
};

export const demoRepositories: Repositories = { stories, places, likes, translations };
