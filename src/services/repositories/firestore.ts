// Repositories backed by Firestore (and Cloud Storage for recordings when it is switched on).
import { firestore } from "@/services/firebase/client";
import { putFile, removeFile } from "@/services/firebase/storage";
import { base64ToBlob, baseMime } from "@/lib/encoding";
import type { MediaData } from "@/types";
import {
  MAX_NAME_LENGTH,
  MAX_PLACE_DESCRIPTION_LENGTH,
  MAX_PLACE_NAME_LENGTH,
  MAX_STORY_LENGTH,
  newPlaceId,
} from "./ids";
import { isPresent, parsePlace, parseStory } from "./schemas";
import type {
  HeritageTranslations,
  LikeRepository,
  PlaceRepository,
  Repositories,
  StoryRepository,
  TranslationRepository,
} from "./types";

const COLLECTIONS = {
  stories: "stories",
  audio: "audio",
  media: "media",
  places: "places",
  likes: "likes",
  heritage: "heritage",
} as const;

async function readMedia(collectionName: "audio" | "media", id: string): Promise<MediaData | null> {
  const { db, fs } = firestore();
  const snapshot = await fs.getDoc(fs.doc(db, collectionName, id));
  return snapshot.exists() ? (snapshot.data() as MediaData) : null;
}

const stories: StoryRepository = {
  async list(status) {
    const { db, fs } = firestore();
    const query = fs.query(fs.collection(db, COLLECTIONS.stories), fs.where("status", "==", status));
    const snapshot = await fs.getDocs(query);
    return snapshot.docs
      .map((doc) => parseStory(doc.id, doc.data()))
      .filter(isPresent)
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  photo: (storyId) => readMedia(COLLECTIONS.media, storyId),
  recording: (storyId) => readMedia(COLLECTIONS.audio, storyId),

  async add(story, { audio, photo }, uid) {
    const { db, fs } = firestore();
    const ref = fs.doc(fs.collection(db, COLLECTIONS.stories));

    // Media first, so an approved story never points at missing audio.
    const audioPath = audio ? await saveRecording(ref.id, audio, uid) : null;
    if (photo) {
      await fs.setDoc(fs.doc(db, COLLECTIONS.media, ref.id), { ...photo, uid });
    }

    await fs.setDoc(ref, {
      placeId: story.placeId,
      name: story.name.slice(0, MAX_NAME_LENGTH),
      role: story.role,
      lang: story.lang,
      text: story.text.slice(0, MAX_STORY_LENGTH),
      translations: story.translations,
      voice: story.voice,
      hasAudio: !!audio,
      audioMime: audio?.mime ?? null,
      audioPath,
      hasPhoto: !!photo,
      status: "pending",
      likes: 0,
      uid,
      createdAt: fs.serverTimestamp(),
    });
    return ref.id;
  },

  async update(storyId, fields) {
    const { db, fs } = firestore();
    await fs.updateDoc(fs.doc(db, COLLECTIONS.stories, storyId), fields);
  },

  async remove({ id, audioPath }) {
    const { db, fs } = firestore();
    await fs.deleteDoc(fs.doc(db, COLLECTIONS.stories, id));
    if (audioPath) await removeFile(audioPath);
    await fs.deleteDoc(fs.doc(db, COLLECTIONS.audio, id)).catch(() => {});
    await fs.deleteDoc(fs.doc(db, COLLECTIONS.media, id)).catch(() => {});
  },

  async toggleLike(storyId, uid) {
    const { db, fs } = firestore();
    const storyRef = fs.doc(db, COLLECTIONS.stories, storyId);
    const likeRef = fs.doc(db, COLLECTIONS.stories, storyId, "likes", uid);
    return fs.runTransaction(db, async (tx) => {
      const [like, story] = await Promise.all([tx.get(likeRef), tx.get(storyRef)]);
      const likes = Number(story.data()?.likes) || 0;
      if (like.exists()) {
        tx.delete(likeRef);
        tx.update(storyRef, { likes: fs.increment(-1) });
        return { liked: false, likes: Math.max(0, likes - 1) };
      }
      tx.set(likeRef, { at: fs.serverTimestamp() });
      tx.update(storyRef, { likes: fs.increment(1) });
      return { liked: true, likes: likes + 1 };
    });
  },
};

/** The real voice goes to Cloud Storage; if Storage isn't set up, into Firestore. Returns the Storage path. */
async function saveRecording(storyId: string, audio: MediaData, uid: string): Promise<string | null> {
  const path = `recordings/${uid}/${storyId}`;
  const blob = base64ToBlob(audio.data, baseMime(audio.mime));
  if (await putFile(path, blob, { storyId })) return path;

  const { db, fs } = firestore();
  await fs.setDoc(fs.doc(db, COLLECTIONS.audio, storyId), { ...audio, uid });
  return null;
}

const places: PlaceRepository = {
  async listApproved() {
    const { db, fs } = firestore();
    const query = fs.query(fs.collection(db, COLLECTIONS.places), fs.where("status", "==", "approved"));
    const snapshot = await fs.getDocs(query);
    return snapshot.docs.map((doc) => parsePlace(doc.id, doc.data())).filter(isPresent);
  },

  async listAll() {
    const { db, fs } = firestore();
    const snapshot = await fs.getDocs(fs.collection(db, COLLECTIONS.places));
    return snapshot.docs.map((doc) => parsePlace(doc.id, doc.data())).filter(isPresent);
  },

  async add(place, uid) {
    const { db, fs } = firestore();
    const id = newPlaceId(place.name);
    await fs.setDoc(fs.doc(db, COLLECTIONS.places, id), {
      ...place,
      name: place.name.slice(0, MAX_PLACE_NAME_LENGTH),
      description: place.description.slice(0, MAX_PLACE_DESCRIPTION_LENGTH),
      status: "pending",
      uid,
      createdAt: fs.serverTimestamp(),
    });
    return id;
  },

  async update(placeId, fields) {
    const { db, fs } = firestore();
    await fs.updateDoc(fs.doc(db, COLLECTIONS.places, placeId), fields);
  },
};

const likes: LikeRepository = {
  async get(target, uid) {
    const { db, fs } = firestore();
    const [total, mine] = await Promise.all([
      fs.getDoc(fs.doc(db, COLLECTIONS.likes, target)),
      uid ? fs.getDoc(fs.doc(db, COLLECTIONS.likes, target, "users", uid)) : null,
    ]);
    return { count: Number(total.data()?.count) || 0, liked: !!mine?.exists() };
  },

  async toggle(target, uid) {
    const { db, fs } = firestore();
    const totalRef = fs.doc(db, COLLECTIONS.likes, target);
    const userRef = fs.doc(db, COLLECTIONS.likes, target, "users", uid);
    return fs.runTransaction(db, async (tx) => {
      const [mine, total] = await Promise.all([tx.get(userRef), tx.get(totalRef)]);
      const count = Number(total.data()?.count) || 0;
      if (mine.exists()) {
        tx.delete(userRef);
        tx.set(totalRef, { count: count - 1 });
        return { liked: false, count: count - 1 };
      }
      tx.set(userRef, { at: fs.serverTimestamp() });
      tx.set(totalRef, { count: count + 1 });
      return { liked: true, count: count + 1 };
    });
  },
};

const translations: TranslationRepository = {
  async list() {
    const { db, fs } = firestore();
    const snapshot = await fs.getDocs(fs.collection(db, COLLECTIONS.heritage));
    const out: HeritageTranslations = {};
    snapshot.forEach((doc) => {
      out[doc.id] = doc.data();
    });
    return out;
  },

  async save(placeId, lang, text) {
    const { db, fs } = firestore();
    await fs.setDoc(fs.doc(db, COLLECTIONS.heritage, placeId), { [lang]: text }, { merge: true });
  },
};

export const firestoreRepositories: Repositories = { stories, places, likes, translations };
