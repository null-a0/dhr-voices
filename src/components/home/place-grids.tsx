"use client";
import Link from "next/link";
import { Mic } from "lucide-react";
import { SITES, STATIONS } from "@/data/places";
import { StationSign } from "@/components/railway/station-sign";
import { Tick } from "@/components/shared/tick";
import { buttonVariants } from "@/components/ui/button";
import { useCommunityPlaces, useJourney, usePreferences } from "@/hooks/use-stores";
import { placeHref } from "@/lib/routes";
import { SightCard, sightGrid } from "./sight-card";

/** The heritage trail: every station on the line, ticked where the visitor has been. */
export function StationGrid() {
  const { visited } = useJourney();
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,190px),1fr))] gap-3.5 max-sm:grid-cols-2 max-sm:gap-3">
      {STATIONS.map((station) => (
        <Link
          key={station.id}
          href={placeHref(station.id)}
          className="relative grid gap-1.5 no-underline transition-transform duration-200 hover:-translate-y-[3px] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
          <StationSign place={station} />
          {visited[station.id] && <Tick className="-top-2 -right-2" />}
          <span className="text-center text-[13px] text-muted-foreground">{station.km} km</span>
        </Link>
      ))}
    </div>
  );
}

export function SightGrid() {
  const { visited } = useJourney();
  return (
    <div className={sightGrid}>
      {SITES.map((site) => (
        <SightCard key={site.id} place={site} story={site.story} visited={!!visited[site.id]} />
      ))}
    </div>
  );
}

/** Places added by the community, if any have been approved. */
export function CommunityPlaces() {
  const places = useCommunityPlaces();
  const { visited } = useJourney();
  const { listenLang } = usePreferences();
  if (!places.length) return null;
  return (
    <div className="mt-10">
      <h2 className="mb-1.5">Places added by the community</h2>
      <p className="mb-[18px] max-w-[70ch] text-muted-foreground">
        Spots locals and visitors care about, added with their stories and reviewed by our team. Each has its own QR code.
      </p>
      <div className={sightGrid}>
        {places.map((place) => (
          <SightCard key={place.id} place={place} story={place.translations?.[listenLang] || place.story} visited={!!visited[place.id]} />
        ))}
      </div>
      <p className="mt-4">
        <Link href="/add" className={buttonVariants({ variant: "outline" })}>
          <Mic /> Add a story about a new place
        </Link>
      </p>
    </div>
  );
}
