import Link from "next/link";
import { Play } from "lucide-react";
import { SightBanner } from "@/components/railway/sight-banner";
import { PlacePhoto, hasPhoto } from "@/components/shared/place-photo";
import { Tick } from "@/components/shared/tick";
import { cardClasses } from "@/components/ui/card";
import { placeHref } from "@/lib/routes";
import { firstSentence } from "@/lib/text";
import { cn } from "@/lib/utils";
import type { Place } from "@/types";

const WORDS_PER_MINUTE = 140;

export function SightCard({ place, story, visited }: { place: Place; story: string; visited: boolean }) {
  const minutes = Math.max(1, Math.round(story.split(/\s+/).length / WORDS_PER_MINUTE));
  return (
    <Link
      href={placeHref(place.id)}
      className={cn(cardClasses, "group relative flex flex-col overflow-hidden text-foreground no-underline transition-colors hover:border-edge-hover")}
    >
      {hasPhoto(place.id) ? <PlacePhoto placeId={place.id} small className="h-[150px]" /> : <SightBanner place={place} />}
      {visited && <Tick className="top-2.5 right-2.5 border-(--dusk1)" />}
      <div className="flex flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4">
        <b className="font-heading text-lg leading-tight font-extrabold">{place.name}</b>
        <span className="line-clamp-3 text-sm text-muted-foreground">{firstSentence(story)}</span>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-bold text-blue-ink group-hover:underline">
          <Play className="size-4" fill="currentColor" aria-hidden /> Listen, about {minutes} min
        </span>
      </div>
    </Link>
  );
}

export const sightGrid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-4";
