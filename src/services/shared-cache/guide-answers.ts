// guideAnswers/{place_mode_narrator_lang_qN_storyhash} = { answer, createdAt }. Written once, never changed.
// Only answers to the suggested questions are shared (they don't depend on the conversation).
import { firestore } from "@/services/firebase/client";
import { cachedRead, cachedWrite } from "./guard";

const COLLECTION = "guideAnswers";
const MAX_ANSWER_LENGTH = 3000;
/** Highest character Firestore sorts after any id with the same prefix. */
const PREFIX_END = "";

export function getSharedAnswer(key: string): Promise<string | null> {
  return cachedRead(
    "answer",
    null,
    async () => {
      const { db, fs } = firestore();
      const snapshot = await fs.getDoc(fs.doc(db, COLLECTION, key));
      return snapshot.exists() ? ((snapshot.data().answer as string | undefined) ?? null) : null;
    },
    5000
  );
}

/** Every saved answer whose key starts with `prefix` (one place + mode + narrator + language), in one request. */
export function getSharedAnswers(prefix: string): Promise<Record<string, string>> {
  return cachedRead(
    "answers",
    {},
    async () => {
      const { db, fs } = firestore();
      const query = fs.query(
        fs.collection(db, COLLECTION),
        fs.where(fs.documentId(), ">=", prefix),
        fs.where(fs.documentId(), "<", prefix + PREFIX_END)
      );
      const snapshot = await fs.getDocs(query);
      const answers: Record<string, string> = {};
      snapshot.forEach((doc) => {
        const answer = doc.data().answer;
        if (typeof answer === "string" && answer) answers[doc.id] = answer;
      });
      return answers;
    },
    6000
  );
}

export function putSharedAnswer(key: string, answer: string): Promise<void> {
  if (!answer) return Promise.resolve();
  return cachedWrite("answer", () => {
    const { db, fs } = firestore();
    return fs.setDoc(fs.doc(db, COLLECTION, key), {
      answer: answer.slice(0, MAX_ANSWER_LENGTH),
      createdAt: fs.serverTimestamp(),
    });
  });
}
