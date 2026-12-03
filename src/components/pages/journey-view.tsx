"use client";
import Link from "next/link";
import { Play } from "lucide-react";
import { PLACES } from "@/data/places";
import { RouteHero } from "@/components/railway/route-profile";
import { Section } from "@/components/shared/section";
import { TrackButton } from "@/components/shared/track-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { cardClasses } from "@/components/ui/card";
import { useJourney } from "@/hooks/use-stores";
import { langName } from "@/lib/languages";
import { placeHref } from "@/lib/routes";
import { splitSentences } from "@/lib/text";
import { cn } from "@/lib/utils";
import { player } from "@/services/audio/player";
import { type SavedItem, badgesWithProgress, removeSaved } from "@/services/journey";

function SavedCard({ item }: { item: SavedItem }) {
  const playSaved = () =>
    player.play({
      key: item.id,
      kind: "speech",
      sentences: splitSentences(item.text ?? ""),
      lang: item.lang ?? "en",
      title: item.title,
      subtitle: "Saved AI story · phone voice",
    });
  return (
    <article className={cn(cardClasses, "grid content-start gap-3 p-[18px]")}>
      <header>
        <b className="block text-lg">{item.title}</b>
        <small className="text-sm text-muted-foreground">{item.type === "ai" ? `AI story in ${langName(item.lang ?? "en")}` : "Place"}</small>
      </header>
      {item.text && <p className="line-clamp-4">{item.text}</p>}
      <div className="flex flex-wrap items-center gap-2.5">
        {item.type === "ai" ? (
          <TrackButton size="sm" trackKey={item.id} onClick={playSaved}>
            <Play fill="currentColor" /> Play
          </TrackButton>
        ) : (
          <Link href={placeHref(item.placeId)} className={buttonVariants({ size: "sm" })}>
            <Play fill="currentColor" /> Open
          </Link>
        )}
        <Button size="sm" variant="outline" onClick={() => removeSaved(item.id)}>
          Remove
        </Button>
      </div>
    </article>
  );
}

export function JourneyView() {
  const journey = useJourney();
  const visited = PLACES.filter((place) => journey.visited[place.id]);
  const badges = badgesWithProgress(journey);

  return (
    <Section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="mb-1.5">My journey</h2>
          <p className="max-w-[70ch] text-muted-foreground">
            Places you&apos;ve explored, stories you saved and badges you earned. Kept on this device, no login needed.
          </p>
        </div>
        <p className="text-lg">
          <b className="font-heading text-[26px] font-extrabold text-tea">{visited.length}</b> of {PLACES.length} places explored
        </p>
      </div>

      <div className="mb-2 overflow-hidden rounded-lg bg-[#0d2a4d]">
        <RouteHero journey visited={journey.visited} />
      </div>

      <h3 className="mt-[18px] mb-2 text-xl font-bold">Badges</h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-3.5">
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={cn(
              "grid gap-1 rounded-lg p-4",
              badge.earned ? "border-[3px] border-[#111] bg-sign text-[#111]" : "border-2 border-dashed border-edge text-muted-foreground",
            )}
          >
            <b className={cn(badge.earned && "font-heading")}>{badge.name}</b>
            <small>{badge.desc}</small>
            <span className="text-[13px] font-bold">{badge.earned ? "Earned" : "Locked"}</span>
          </div>
        ))}
      </div>

      <h3 className="mt-[18px] mb-2 text-xl font-bold">Saved</h3>
      {journey.saved.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,360px),1fr))] gap-3.5">
          {journey.saved.map((item) => (
            <SavedCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">Nothing saved yet. Use &quot;Save&quot; on any place or AI story.</p>
      )}

      <h3 className="mt-[18px] mb-2 text-xl font-bold">Explored</h3>
      {visited.length ? (
        <p className="flex flex-wrap gap-2">
          {visited.map((place) => (
            <Link
              key={place.id}
              href={placeHref(place.id)}
              className="inline-flex min-h-10 items-center rounded-full border border-line bg-card px-3.5 py-1.5 text-sm text-foreground no-underline hover:border-blue-ink"
            >
              {place.name}
            </Link>
          ))}
        </p>
      ) : (
        <p className="text-muted-foreground">No places yet: scan a QR code to begin.</p>
      )}
    </Section>
  );
}
