export type LangCode = "en" | "hi" | "ne" | "bn";
export type ByLang = Partial<Record<LangCode, string>>;

export interface Source {
  label: string;
  url: string;
}

export interface TimelineEvent {
  year: string;
  text: string;
}

export type PlaceType = "station" | "site" | "community";

export interface Place {
  id: string;
  name: string;
  /** Name in Hindi, shown on the station signboard. */
  hi?: string;
  /** Distance from New Jalpaiguri along the line. */
  km?: number;
  /** Altitude in metres. */
  alt?: number;
  type: PlaceType;
  /** The heritage story (or, for a community place, its description). */
  story: string;
  /** Language `story` is written in. Built-in places are English. */
  storyLang?: LangCode;
  /** Ready-made translations of `story` (community places). */
  translations?: ByLang;
  /** The only facts the AI may state as true for this place. */
  facts: string[];
  /** Local traditions: shown and used separately from verified facts. */
  folklore: string[];
  timeline: TimelineEvent[];
  sources: Source[];
  lat?: number | null;
  lng?: number | null;
  community?: boolean;
}

export interface WholeLineEvent extends TimelineEvent {
  place: string;
}

export interface FaqEntry {
  q: string[];
  a: string;
}

export interface User {
  uid: string;
  name: string;
  email: string | null;
  photo: string | null;
}

export interface VoiceProfile {
  gender: "female" | "male" | "unknown";
  age: "child" | "young" | "adult" | "elder";
  pace: "slow" | "medium" | "fast";
  tone: string;
}

export type StoryStatus = "pending" | "approved" | "rejected" | "hidden";

export interface Story {
  id: string;
  placeId: string;
  name: string;
  role: string;
  lang: LangCode;
  text: string;
  translations: ByLang;
  hasAudio: boolean;
  audioMime?: string | null;
  audioPath?: string | null;
  voice?: VoiceProfile | null;
  hasPhoto?: boolean;
  status: StoryStatus;
  likes: number;
  uid?: string;
  createdAt: number;
}

/** Base64 payload with its MIME type (recordings and photos). */
export interface MediaData {
  data: string;
  mime: string;
}

export type PlaceStatus = "pending" | "approved" | "rejected";

/** A place proposed by a visitor together with a story. */
export interface CommunityPlaceDoc {
  id: string;
  name: string;
  description: string;
  lang: LangCode;
  translations: ByLang;
  lat: number | null;
  lng: number | null;
  status: PlaceStatus;
  uid?: string;
  createdAt?: number;
}

export type NarratorKey = "driver" | "elder" | "historian" | "child";
export type StyleKey = "documentary" | "emotional" | "cinematic" | "local";
export type LengthKey = "short" | "medium" | "long";
export type AudienceKey = "tourists" | "children" | "experts";

export interface AiOpts {
  narrator: NarratorKey;
  style: StyleKey;
  length: LengthKey;
  audience: AudienceKey;
}

/** An AI story in its base language plus any translations. */
export interface AiStoryText {
  baseLang: LangCode;
  textByLang: ByLang;
}

export interface ChatTurn {
  role: "user" | "model";
  text: string;
}
