import type { StoryStatus } from "@/types";

export const queryKeys = {
  stories: (status: StoryStatus) => ["stories", status] as const,
  likes: (target: string, uid: string | null) => ["likes", target, uid] as const,
  adminPlaces: ["admin", "places"] as const,
  heritageTranslations: ["heritage-translations"] as const,
};
