import Link from "next/link";
import { PLACES, STATIONS } from "@/data/places";
import { distanceKm } from "@/data/places-extra";
import { placeHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { Place } from "@/types";

const NEARBY_COUNT = 4;

function NextCard({
  href,
  note,
  name,
  soft = false,
}: {
  href: string;
  note: string;
  name: string;
  soft?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "grid gap-1 rounded-lg border px-[18px] py-4 no-underline transition-[filter,border-color]",
        soft
          ? "border-line bg-card text-foreground hover:border-edge-hover"
          : "on-blue border-primary bg-primary text-white hover:brightness-110"
      )}
    >
      <small className="opacity-85">{note}</small>
      <b className={cn("font-heading text-lg", soft && "text-blue-ink")}>
        {name}
      </b>
    </Link>
  );
}

function climbNote(from: Place, to: Place) {
  const km = ((to.km ?? 0) - (from.km ?? 0)).toFixed(1);
  if (!to.alt || !from.alt) return `Next on the line, ${km} km`;
  const metres = to.alt - from.alt;
  return `Next on the line, ${km} km and ${metres > 0 ? "+" : ""}${metres} m`;
}

/** The next and previous stops on the line, and the places nearest to this one. */
export function ExploreNext({ place }: { place: Place }) {
  const index = STATIONS.findIndex((station) => station.id === place.id);
  const next = index >= 0 ? STATIONS[index + 1] : undefined;
  const previous = index > 0 ? STATIONS[index - 1] : undefined;
  // The next and previous stops already have their own cards.
  const nearby = PLACES.filter(
    (other) => ![place.id, next?.id, previous?.id].includes(other.id)
  )
    .map((other) => ({ other, km: distanceKm(place, other) }))
    .filter((entry): entry is { other: Place; km: number } => entry.km !== null)
    .sort((a, b) => a.km - b.km)
    .slice(0, NEARBY_COUNT);

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-3.5">
      {next && (
        <NextCard
          href={placeHref(next.id)}
          note={climbNote(place, next)}
          name={`${next.name} →`}
        />
      )}
      {previous && (
        <NextCard
          href={placeHref(previous.id)}
          note="Previous stop"
          name={`← ${previous.name}`}
        />
      )}
      {nearby.map(({ other, km }) => (
        <NextCard
          key={other.id}
          soft
          href={placeHref(other.id)}
          note={`Nearby, ${km < 1 ? "under 1" : `about ${km.toFixed(1)}`} km`}
          name={other.name}
        />
      ))}
    </div>
  );
}
