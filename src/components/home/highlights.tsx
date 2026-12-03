"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Play } from "lucide-react";
import { PLACES } from "@/data/places";
import { cardClasses } from "@/components/ui/card";
import { useJourney } from "@/hooks/use-stores";
import { placeHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { badgesWithProgress, storyOfTheDay } from "@/services/journey";
import { findPlace } from "@/services/places/community-places";
import { NearMe } from "./near-me";

const noSubscribe = () => () => {};

/** Story of the day: picked on the visitor's device, so it changes daily without a rebuild. */
function StoryOfTheDay() {
  const place = useSyncExternalStore(noSubscribe, storyOfTheDay, () => null);
  if (!place) return <div className="min-h-[220px] rounded-lg bg-primary" aria-hidden />;
  const teaser = `${place.story.split(". ").slice(0, 2).join(". ")}.`;
  return (
    <Link
      href={placeHref(place.id)}
      className="on-blue group grid content-start gap-2 rounded-lg bg-primary p-[22px] text-white no-underline"
    >
      <small className="text-sm font-bold text-sign">Story of the day</small>
      <b className="font-heading text-[26px] leading-tight tracking-tight">{place.name}</b>
      <span className="line-clamp-3 text-white/88">{teaser}</span>
      <em className="mt-2 inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-full bg-sign px-[18px] py-2 font-extrabold text-[#111] not-italic transition-colors group-hover:bg-sign-hover">
        <Play className="size-[18px]" fill="currentColor" aria-hidden /> Listen
      </em>
    </Link>
  );
}

function JourneyCard() {
  const journey = useJourney();
  const visitedCount = Object.keys(journey.visited).length;
  const badges = badgesWithProgress(journey).filter((badge) => badge.earned).length;
  const recent = journey.recent.slice(0, 3).map((id) => findPlace(id)?.name).filter(Boolean);
  return (
    <Link href="/journey" className={cn(cardClasses, "block p-[clamp(16px,2.5vw,26px)] text-foreground no-underline transition-colors hover:border-edge-hover")}>
      <h3 className="mb-2 text-xl font-bold">My journey</h3>
      <div className="my-1.5 h-3 overflow-hidden rounded-full bg-tint">
        <i className="block h-full rounded-[inherit] bg-tea" style={{ width: `${Math.round((visitedCount / PLACES.length) * 100)}%` }} />
      </div>
      <p>
        <b>{visitedCount}</b> of {PLACES.length} places explored, <b>{badges}</b> badges earned
      </p>
      <p className="my-2 text-sm text-muted-foreground">
        {recent.length ? `Recently: ${recent.join(", ")}` : "Scan or tap a place to start collecting."}
      </p>
    </Link>
  );
}

export function Highlights() {
  return (
    <section className="band grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-[18px]">
      <StoryOfTheDay />
      <NearMe />
      <JourneyCard />
    </section>
  );
}
