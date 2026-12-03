import type { ByLang, CommunityPlaceDoc, LangCode, MediaData, Story, StoryStatus, VoiceProfile } from "@/types";

export interface NewStory {
  placeId: string;
  name: string;
  role: string;
  lang: LangCode;
  text: string;
  translations: ByLang;
  voice: VoiceProfile | null;
}

export interface NewPlace {
  name: string;
  description: string;
  lang: LangCode;
  translations: ByLang;
  lat: number | null;
  lng: number | null;
}

export interface StoryMedia {
  audio: MediaData | null;
  photo: MediaData | null;
}

export interface LikeState {
  count: number;
  liked: boolean;
}

/** heritage translations by place id, e.g. { ghum: { hi: "…", bn: "…" } } */
export type HeritageTranslations = Record<string, ByLang>;

export interface StoryRepository {
  list(status: StoryStatus): Promise<Story[]>;
  photo(storyId: string): Promise<MediaData | null>;
  /** A recording kept in the database (older stories, or when Cloud Storage isn't set up). */
  recording(storyId: string): Promise<MediaData | null>;
  add(story: NewStory, media: StoryMedia, uid: string): Promise<string>;
  update(storyId: string, fields: Partial<Story>): Promise<void>;
  remove(story: Pick<Story, "id" | "audioPath">): Promise<void>;
  /** One like per account. Returns the new state. */
  toggleLike(storyId: string, uid: string): Promise<{ liked: boolean; likes: number }>;
}

export interface PlaceRepository {
  listApproved(): Promise<CommunityPlaceDoc[]>;
  listAll(): Promise<CommunityPlaceDoc[]>;
  add(place: NewPlace, uid: string): Promise<string>;
  update(placeId: string, fields: Partial<CommunityPlaceDoc>): Promise<void>;
}

/** Likes for heritage stories and shared AI stories: target = "heritage_<placeId>" or "ai_<key>_<hash>". */
export interface LikeRepository {
  get(target: string, uid: string | null): Promise<LikeState>;
  toggle(target: string, uid: string): Promise<LikeState>;
}

/** Heritage translations checked by the admin. */
export interface TranslationRepository {
  list(): Promise<HeritageTranslations>;
  save(placeId: string, lang: LangCode, text: string): Promise<void>;
}

export interface Repositories {
  stories: StoryRepository;
  places: PlaceRepository;
  likes: LikeRepository;
  translations: TranslationRepository;
}
