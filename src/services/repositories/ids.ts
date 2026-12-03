const randomPart = (length: number) => Math.random().toString(36).slice(2, 2 + length);

function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "place";
}

/** Community place ids start with "c-", e.g. "c-old-mirik-bridge-4k2p". */
export const newPlaceId = (name: string) => `c-${slugify(name)}-${randomPart(4)}`;

/** Local id for a story saved in demo mode. */
export const newLocalId = () => randomPart(8) + Date.now().toString(36);

export const MAX_NAME_LENGTH = 60;
export const MAX_STORY_LENGTH = 5000;
export const MAX_PLACE_NAME_LENGTH = 80;
export const MAX_PLACE_DESCRIPTION_LENGTH = 1500;
