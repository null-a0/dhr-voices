import { Coffee, HandHeart, Leaf, MapPin, ShoppingBasket } from "lucide-react";
import { Section, SectionHeading } from "@/components/shared/section";
import {
  LOCAL_KIND_LABEL,
  LOCAL_SPOTS,
  type LocalKind,
  type LocalSpot,
  mapLink,
} from "@/data/local-hands";
import { distanceKm } from "@/data/places-extra";
import type { Place } from "@/types";

const MAX_KM = 8;
const SHOW = 3;

const ICON: Record<LocalKind, typeof Leaf> = {
  tea: Leaf,
  craft: HandHeart,
  food: Coffee,
  market: ShoppingBasket,
};

/** Tea gardens, crafts and food near this place, so a visit also supports the people who live here. */
export function LocalHands({ place }: { place: Place }) {
  const near = LOCAL_SPOTS.map((spot) => ({
    spot,
    km: distanceKm(place, spot),
  }))
    .filter(
      (entry): entry is { spot: LocalSpot; km: number } =>
        entry.km !== null && entry.km <= MAX_KM
    )
    .sort((a, b) => a.km - b.km)
    .slice(0, SHOW);
  if (!near.length) return null;

  return (
    <Section tint>
      <SectionHeading
        title={
          <>
            <HandHeart className="text-tea size-6" aria-hidden /> Support local
            hands
          </>
        }
        sub="Tea, crafts and food from the people of these hills. Buying directly from them keeps the region's living heritage going."
      />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3.5">
        {near.map(({ spot, km }) => {
          const Icon = ICON[spot.kind];
          return (
            <article
              key={spot.id}
              className="border-line bg-card grid content-start gap-1.5 rounded-lg border p-4"
            >
              <small className="text-muted-foreground flex items-center gap-1.5">
                <Icon className="text-tea size-4" aria-hidden />{" "}
                {LOCAL_KIND_LABEL[spot.kind]} ·{" "}
                {km < 1 ? "under 1 km" : `about ${km.toFixed(1)} km`}
              </small>
              <b className="font-heading text-blue-ink text-lg">{spot.name}</b>
              <p className="text-sm">{spot.blurb}</p>
              <a
                href={mapLink(spot)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 flex items-center gap-1 text-sm font-bold"
              >
                <MapPin className="size-4" aria-hidden /> View on map
              </a>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
