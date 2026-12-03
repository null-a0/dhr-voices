import type { MediaData } from "@/types";

const MAX_SIDE = 1024;
/** Keeps a photo inside one Firestore document (about 1 MB, with base64 overhead). */
const MAX_DATA_URL_CHARS = 900_000;
const START_QUALITY = 0.8;
const MIN_QUALITY = 0.4;
const QUALITY_STEP = 0.1;

export interface ResizedPhoto extends MediaData {
  /** A data URL for the preview. */
  url: string;
}

/** Resizes a picked photo to at most 1024 px, as JPEG, small enough to store. */
export async function resizePhoto(file: File): Promise<ResizedPhoto> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let quality = START_QUALITY;
  let url = canvas.toDataURL("image/jpeg", quality);
  while (url.length > MAX_DATA_URL_CHARS && quality > MIN_QUALITY) {
    quality -= QUALITY_STEP;
    url = canvas.toDataURL("image/jpeg", quality);
  }
  return { data: url.split(",")[1], mime: "image/jpeg", url };
}
