"use client";
import Link from "next/link";
import { Bookmark, MapPin, ScanLine, Share2 } from "lucide-react";
import { STATIONS } from "@/data/places";
import { StationSign } from "@/components/railway/station-sign";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth, useJourney } from "@/hooks/use-stores";
import { placeHref } from "@/lib/routes";
import { shareLink } from "@/lib/share";
import { isSaved, toggleSaved } from "@/services/journey";
import { toast } from "@/services/toast";
import type { Place } from "@/types";

export function PlaceIdentity({ place }: { place: Place }) {
  const { isAdmin } = useAuth();
  const journey = useJourney();
  const saveId = `place:${place.id}`;
  const saved = isSaved(journey, saveId);
  const stationIndex = STATIONS.findIndex((station) => station.id === place.id);

  const toggleSave = () => {
    const on = toggleSaved({ id: saveId, type: "place", placeId: place.id, title: place.name });
    toast(on ? "Saved to My journey." : "Removed from My journey.");
  };

  return (
    <div className="sticky top-[90px] grid gap-3.5 max-[860px]:static">
      <StationSign place={place} big />
      <div className="grid gap-1 text-sm text-muted-foreground">
        {place.km != null && (
          <span className="flex items-center gap-1.5">
            <MapPin className="size-4 text-tea" aria-hidden /> {place.km} km from New Jalpaiguri
          </span>
        )}
        <span>
          {stationIndex >= 0
            ? `Stop ${stationIndex + 1} of ${STATIONS.length} on the line`
            : place.community
              ? "Added by the community"
              : "Darjeeling sight"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button size="sm" variant="outline" onClick={() => shareLink(place.name, `${location.origin}${placeHref(place.id)}`)}>
          <Share2 /> Share
        </Button>
        <Button size="sm" variant="outline" aria-pressed={saved} onClick={toggleSave}>
          <Bookmark /> {saved ? "Saved" : "Save"}
        </Button>
        {isAdmin && (
          <Link href={`/qr?place=${encodeURIComponent(place.id)}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
            <ScanLine /> QR code
          </Link>
        )}
      </div>
    </div>
  );
}
