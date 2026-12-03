"use client";
// The player bar at the bottom of every page, and the photo shared with a story while it plays.
import { useEffect, useState } from "react";
import { Pause, Play, SkipForward, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlayer } from "@/hooks/use-stores";
import { cn } from "@/lib/utils";
import { player, type PlayerState, type Track } from "@/services/audio/player";

function statusLine(state: PlayerState): string {
  const track = state.track;
  if (!track) return "";
  if (state.status === "error") return state.error ?? "Could not play.";
  if (state.status === "loading") {
    return track.kind === "speech" && track.natural ? "Preparing the natural voice… please wait" : "Loading…";
  }
  return `${track.subtitle ?? ""}${state.engine === "natural" ? " · natural AI voice" : ""}`;
}

/** The track's photo (if any), loaded once per track. */
function useTrackPhoto(track: Track | null) {
  const [photo, setPhoto] = useState<{ track: Track; url: string } | null>(null);
  useEffect(() => {
    if (!track?.image) return;
    let cancelled = false;
    track
      .image()
      .catch(() => null)
      .then((url) => {
        if (!cancelled && url) setPhoto({ track, url });
      });
    return () => {
      cancelled = true;
    };
  }, [track]);
  return photo && photo.track === track ? photo.url : null;
}

export function PlayerBar() {
  const state = usePlayer();
  const { track, status, progress, queue, queueIndex } = state;
  const photo = useTrackPhoto(track);
  const [photoHiddenFor, setPhotoHiddenFor] = useState<Track | null>(null);

  if (!track) return null;
  const loading = status === "loading";
  const showPhoto = !!photo && photoHiddenFor !== track;
  const line = track.kind === "speech" ? (track.sentences[state.sentence] ?? track.subtitle) : track.subtitle;
  const hasNext = queue.length > 0 && queueIndex < queue.length - 1;

  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-sign bg-card px-[max(3vw,10px)] pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]">
      {showPhoto && (
        <div className="relative mx-auto mb-2.5 max-w-[1000px]">
          <figure className="grid gap-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
            <img
              src={photo}
              alt={track.imageAlt ?? "Photo shared with this story"}
              className="block max-h-[min(42vh,380px)] w-full rounded-sm bg-[#1b2621] object-contain dark:bg-black"
            />
            <figcaption className="grid gap-0.5 text-sm">
              <b>{track.title}</b>
              <span className="line-clamp-2 text-muted-foreground">{line}</span>
            </figcaption>
          </figure>
          <Button
            size="inline"
            className="absolute top-2 right-2 size-[38px] border-0 bg-black/60 p-0 text-white"
            aria-label="Hide photo"
            title="Hide photo"
            onClick={() => setPhotoHiddenFor(track)}
          >
            <X />
          </Button>
        </div>
      )}

      <div className="mx-auto flex max-w-[1000px] items-center gap-3">
        {photo && !showPhoto && (
          <button
            className="size-12 flex-none cursor-pointer overflow-hidden rounded-sm border-2 border-sign p-0"
            aria-label="Show photo"
            title="Show photo"
            onClick={() => setPhotoHiddenFor(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
            <img src={photo} alt="" className="block size-full object-cover" />
          </button>
        )}
        <Button
          size="icon"
          className="on-blue"
          aria-label={loading ? "Loading the voice" : status === "playing" ? "Pause" : "Play"}
          onClick={() => player.toggle()}
        >
          {loading ? (
            <span className="size-5 animate-spin rounded-full border-[3px] border-current border-r-transparent" aria-hidden />
          ) : status === "playing" ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </Button>
        <div className="grid flex-1 gap-0.5">
          <b className="truncate">{track.title}</b>
          <small className="truncate text-muted-foreground">{statusLine(state)}</small>
          <ProgressBar value={progress} loading={loading} />
        </div>
        {hasNext && (
          <Button size="icon" variant="ghost" aria-label="Next" onClick={() => player.next()}>
            <SkipForward fill="currentColor" />
          </Button>
        )}
        <Button size="icon" variant="ghost" aria-label="Stop" onClick={() => player.stop()}>
          <Square fill="currentColor" />
        </Button>
      </div>
    </div>
  );
}

export function ProgressBar({ value, loading = false, className }: { value: number; loading?: boolean; className?: string }) {
  return (
    <div className={cn("mt-1 h-1.5 overflow-hidden rounded-full bg-tint", className)}>
      <i
        className={cn("block h-full rounded-[inherit] bg-blue-ink transition-[width] duration-300", loading && "bar-loading")}
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </div>
  );
}
