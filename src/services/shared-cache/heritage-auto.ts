// heritageAuto/{placeId} = { hi, ne, bn }: heritage translations made on the fly for visitors.
// The admin's checked translations (collection "heritage") take priority over these.
import { firestore } from "@/services/firebase/client";
import type { ByLang } from "@/types";
import { cachedRead, cachedWrite } from "./guard";

const COLLECTION = "heritageAuto";

export function getVisitorTranslations(): Promise<Record<string, ByLang>> {
  return cachedRead("heritage", {}, async () => {
    const { db, fs } = firestore();
    const snapshot = await fs.getDocs(fs.collection(db, COLLECTION));
    const out: Record<string, ByLang> = {};
    snapshot.forEach((doc) => {
      out[doc.id] = doc.data() as ByLang;
    });
    return out;
  });
}

/** Adds only the languages that were missing; existing ones are never changed. */
export function putVisitorTranslations(placeId: string, byLang: ByLang): Promise<void> {
  if (!Object.keys(byLang).length) return Promise.resolve();
  return cachedWrite("heritage", () => {
    const { db, fs } = firestore();
    return fs.setDoc(fs.doc(db, COLLECTION, placeId), byLang, { merge: true });
  });
}
