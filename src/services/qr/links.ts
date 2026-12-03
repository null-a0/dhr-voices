// Addresses of places, and what the QR scanner accepts.
import { SITE_HOSTS, SITE_URL } from "@/config/app";
import { placeHref, withQuery } from "@/lib/routes";
import { allPlaces, findPlace } from "@/services/places/community-places";

/**
 * The address printed in a place's QR code. Always on SITE_URL, so nobody can make official-looking
 * codes for another website from inside the app.
 */
export const qrCodeUrl = (id: string) => withQuery(`${SITE_URL.replace(/\/+$/, "")}${placeHref(id)}`, "qr");

/** If the QR code is a web address on ANOTHER site (a fake or tampered sticker): that site's name. */
export function foreignHost(text: string): string | null {
  try {
    const url = new URL(String(text).trim());
    if (!/^https?:$/.test(url.protocol)) return url.protocol.replace(":", "");
    return SITE_HOSTS.includes(url.hostname) ? null : url.hostname;
  } catch {
    return null; // not a URL (for example a bare place id)
  }
}

/**
 * The place id a QR code points to, or null. Understands current links (/p/ghum, /place?id=c-…),
 * the older hash links printed earlier (#/p/ghum), a bare id or a place name.
 * Codes from other websites are never accepted.
 */
export function placeIdFromQr(text: string): string | null {
  if (!text || foreignHost(text)) return null;
  const raw = String(text).trim();

  const fromLink =
    raw.match(/#\/p\/([a-z0-9-]+)/i)?.[1] ?? raw.match(/\/p\/([a-z0-9-]+)/i)?.[1] ?? raw.match(/[?&]id=(c-[a-z0-9-]+)/i)?.[1];
  if (fromLink && findPlace(fromLink.toLowerCase())) return fromLink.toLowerCase();

  const lower = raw.toLowerCase();
  if (findPlace(lower)) return lower;
  return allPlaces().find((place) => place.name.toLowerCase() === lower)?.id ?? null;
}
