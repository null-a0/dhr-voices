import { cn } from "@/lib/utils";
import { formatMetres } from "@/lib/text";
import type { Place } from "@/types";

/** The yellow Indian Railways station signboard: name, Hindi name, altitude. */
export function StationSign({ place, big = false, className }: { place: Place; big?: boolean; className?: string }) {
  const caption = place.alt
    ? `ALTITUDE ${formatMetres(place.alt)} M`
    : place.type === "site"
      ? "DARJEELING"
      : place.community
        ? "COMMUNITY PLACE"
        : "DHR LOOP";
  return (
    <div className={cn("sign", big && "big", className)}>
      <b>{place.name}</b>
      {place.hi && <span lang="hi">{place.hi}</span>}
      <small>{caption}</small>
    </div>
  );
}
