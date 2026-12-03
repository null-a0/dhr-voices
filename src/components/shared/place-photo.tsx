import { PLACE_PHOTOS } from "@/data/place-photos";
import { cn } from "@/lib/utils";

export const hasPhoto = (placeId: string) => placeId in PLACE_PHOTOS;

/**
 * A real photo of the place (Wikimedia Commons, freely licensed) with its required credit.
 * `small` is for cards: a lighter file and a credit that doesn't take a click (the card is a link).
 */
export function PlacePhoto({
  placeId,
  small = false,
  className,
}: {
  placeId: string;
  small?: boolean;
  className?: string;
}) {
  const photo = PLACE_PHOTOS[placeId];
  if (!photo) return null;
  const credit = `Photo: ${photo.author} · ${photo.license}`;
  return (
    <figure className={cn("relative overflow-hidden bg-(--dusk1)", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static export: images are served as plain files */}
      <img
        src={small ? photo.small : photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        loading={small ? "lazy" : "eager"}
        decoding="async"
        className="size-full object-cover"
      />
      <figcaption className="absolute right-0 bottom-0 max-w-full truncate rounded-tl-md bg-black/55 px-2 py-0.5 text-[11px] text-white">
        {small ? (
          credit
        ) : (
          <a
            href={photo.page}
            target="_blank"
            rel="noreferrer"
            className="text-white"
          >
            {credit}
          </a>
        )}
      </figcaption>
    </figure>
  );
}
