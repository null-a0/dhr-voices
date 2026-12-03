"use client";
// THE PLACE PAGE: the heritage story or the AI story studio, a synced transcript, the natural voice,
// the guide, sources, the next stops and community voices.
import Link from "next/link";
import { useEffect, useRef } from "react";
import { STATIONS } from "@/data/places";
import { RouteProfile } from "@/components/railway/route-profile";
import { SightBanner } from "@/components/railway/sight-banner";
import { Section } from "@/components/shared/section";
import { markVisited } from "@/services/journey";
import type { Place } from "@/types";
import { CommunityVoices } from "./community-voices";
import { ExploreNext } from "./explore-next";
import { GuideChat } from "./guide-chat";
import { PlaceIdentity } from "./place-identity";
import { StoryStudio } from "./story-studio";
import { announceBadges, useStoryStudio } from "./use-story-studio";

export interface ArrivedBy {
  /** Opened from a QR code. */
  qr: boolean;
  /** Opened from the in-app scanner: start playing right away. */
  autoplay: boolean;
}

function ScannedBanner({ place, autoplay }: { place: Place; autoplay: boolean }) {
  return (
    <div className="on-sign flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-sign px-[max(5vw,16px)] py-3.5 text-lg text-[#111]">
      <span>
        {autoplay ? (
          <>
            Scanned: <b>{place.name}</b>. Playing its story now…
          </>
        ) : (
          <>
            You scanned the QR code at <b>{place.name}</b>. Tap <b>Listen</b> to hear its story.
          </>
        )}
      </span>
      <Link href="/scan" className="font-bold text-[#111]">
        Scan another
      </Link>
    </div>
  );
}

function PlacePicture({ place }: { place: Place }) {
  const onLine = STATIONS.some((station) => station.id === place.id);
  return (
    <div className="col-span-full overflow-hidden rounded-lg bg-(--sky1)">
      {onLine ? (
        <>
          <RouteProfile mode="strip" here={place.id} className="max-sm:hidden" />
          <RouteProfile mode="strip" here={place.id} narrow className="sm:hidden" />
        </>
      ) : (
        <SightBanner place={place} big />
      )}
    </div>
  );
}

export function PlaceView({ place, arrivedBy }: { place: Place; arrivedBy: ArrivedBy }) {
  const studio = useStoryStudio(place);
  const autoplayed = useRef(false);

  useEffect(() => {
    announceBadges(markVisited(place.id));
  }, [place.id]);

  // From the scanner: play as soon as the story is ready, then drop "auto" so a reload doesn't replay it.
  const ready = studio.phase === "ready" && !studio.prep.locked;
  useEffect(() => {
    if (!arrivedBy.autoplay || autoplayed.current || !ready) return;
    autoplayed.current = true;
    studio.playFrom(0);
    history.replaceState(null, "", location.pathname + location.search.replace(/[&?]auto\b/, ""));
  }, [arrivedBy.autoplay, ready, studio]);

  return (
    <>
      {arrivedBy.qr && <ScannedBanner place={place} autoplay={arrivedBy.autoplay} />}
      <section className="band grid grid-cols-[minmax(0,4fr)_minmax(0,8fr)] items-start gap-[clamp(16px,3vw,36px)] max-[860px]:grid-cols-1">
        <PlacePicture place={place} />
        <PlaceIdentity place={place} />
        <StoryStudio studio={studio} place={place} />
      </section>

      <Section tint>
        <GuideChat place={place} studio={studio} />
      </Section>

      <Section>
        <h2 className="mb-4">Explore next</h2>
        <ExploreNext place={place} />
      </Section>

      <Section>
        <CommunityVoices place={place} />
      </Section>
    </>
  );
}
