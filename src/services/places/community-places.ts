// Places added by the community (approved by the admin); ids start with "c-".
// They have no verified fact list: their "story" is the visitor's description, reviewed by the admin.
// Kept as a small external store so pages re-render when the list arrives.
import { PLACES } from "@/data/places";
import { LOCAL_KEYS, readJson, writeJson } from "@/lib/local-store";
import { repositories } from "@/services/repositories";
import type { CommunityPlaceDoc, Place } from "@/types";

/** One shared empty list: React compares snapshots by reference, so a new [] each call would loop forever. */
const NO_PLACES: Place[] = [];
let communityPlaces: Place[] = NO_PLACES;
const listeners = new Set<() => void>();

export const communityPlacesStore = {
  get: () => communityPlaces,
  getServer: (): Place[] => NO_PLACES,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

function setCommunityPlaces(docs: CommunityPlaceDoc[]) {
  communityPlaces = docs.map(toPlace);
  listeners.forEach((listener) => listener());
}

function toPlace(doc: CommunityPlaceDoc): Place {
  const english = doc.translations.en;
  return {
    id: doc.id,
    name: doc.name,
    type: "community",
    community: true,
    story: english || doc.description,
    storyLang: english ? "en" : doc.lang,
    translations: doc.translations,
    lat: doc.lat,
    lng: doc.lng,
    facts: [],
    folklore: [],
    timeline: [],
    sources: [],
  };
}

/** Shows the device copy at once (and offline), then the current list once it is fetched. */
export function showSavedCommunityPlaces() {
  setCommunityPlaces(
    readJson<CommunityPlaceDoc[]>(LOCAL_KEYS.communityPlaces) ?? []
  );
}

export async function refreshCommunityPlaces() {
  try {
    const approved = await repositories.places.listApproved();
    setCommunityPlaces(approved);
    writeJson(LOCAL_KEYS.communityPlaces, approved);
  } catch (error) {
    console.warn("[places] could not load community places", error);
  }
}

export const allPlaces = (): Place[] => [...PLACES, ...communityPlaces];

export function findPlace(id: string | null | undefined): Place | undefined {
  if (!id) return undefined;
  return (
    PLACES.find((place) => place.id === id) ??
    communityPlaces.find((place) => place.id === id)
  );
}
