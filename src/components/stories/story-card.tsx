"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, Play } from "lucide-react";
import { NATURAL_VOICE, ROLES } from "@/config/app";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cardClasses } from "@/components/ui/card";
import { TrackButton } from "@/components/shared/track-button";
import { useToggleStoryLike } from "@/hooks/queries/use-stories";
import { useAuth } from "@/hooks/use-stores";
import { errorMessage } from "@/lib/async";
import { langName } from "@/lib/languages";
import { placeHref } from "@/lib/routes";
import { initials, timeAgo } from "@/lib/text";
import { cn } from "@/lib/utils";
import { player } from "@/services/audio/player";
import { findPlace } from "@/services/places/community-places";
import { storyPhotoUrl, storyTextIn, storyTrack, storyTrackKey } from "@/services/stories/community-stories";
import { toast } from "@/services/toast";
import type { LangCode, Story } from "@/types";

const AVATAR_COLOURS: Record<string, string> = { tea: "bg-[#2e6b45]", worker: "bg-[#8a4a22]" };

function StoryPhoto({ story }: { story: Story }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    storyPhotoUrl(story.id).then((found) => !cancelled && setUrl(found));
    return () => {
      cancelled = true;
    };
  }, [story.id]);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element -- a local object URL
  return <img src={url} alt={`Photo shared by ${story.name}`} className="max-h-80 w-full rounded-sm object-cover" />;
}

export function StoryCard({ story, lang, liked }: { story: Story; lang: LangCode; liked: boolean }) {
  const { user } = useAuth();
  const toggleLike = useToggleStoryLike();
  const place = findPlace(story.placeId);
  const readsInLang = !(story.hasAudio && story.lang === lang);

  const like = () => {
    if (!user) return toast("Sign in with Google to like stories.");
    toggleLike.mutate(story, { onError: (error) => toast(`Could not like: ${errorMessage(error)}`) });
  };
  const isLiked = toggleLike.data?.storyId === story.id ? toggleLike.data.liked : liked;

  return (
    <article className={cn(cardClasses, "grid content-start gap-3 p-[18px]")}>
      <header className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className={cn(
              "grid size-10 flex-none place-items-center rounded-full bg-primary font-heading text-sm font-extrabold text-white",
              AVATAR_COLOURS[story.role],
            )}
          >
            {initials(story.name)}
          </span>
          <div>
            <b className="block text-lg">{story.name}</b>
            <small className="text-sm text-muted-foreground">
              {ROLES[story.role] ?? story.role} at <Link href={placeHref(story.placeId)}>{place?.name ?? story.placeId}</Link>,{" "}
              {timeAgo(story.createdAt)}
            </small>
          </div>
        </div>
        <Badge variant={story.hasAudio ? "sign" : "default"}>{story.hasAudio ? "Real voice" : "Written"}</Badge>
      </header>

      {story.hasPhoto && <StoryPhoto story={story} />}
      <p className="line-clamp-4">{storyTextIn(story, lang)}</p>

      <div className="flex flex-wrap items-center gap-2.5">
        {story.hasAudio && (
          <TrackButton size="sm" trackKey={storyTrackKey.real(story)} onClick={() => player.play(storyTrack(story, story.lang))}>
            <Play fill="currentColor" /> Original voice ({langName(story.lang)})
          </TrackButton>
        )}
        {readsInLang && (
          <TrackButton size="sm" variant="tea" trackKey={storyTrackKey.read(story, lang)} onClick={() => player.play(storyTrack(story, lang))}>
            <Play fill="currentColor" /> Listen in {langName(lang)}
          </TrackButton>
        )}
        {NATURAL_VOICE && (
          <TrackButton
            size="inline"
            variant="link"
            trackKey={storyTrackKey.read(story, lang, true)}
            title="Read by your phone's own voice: works offline"
            onClick={() => player.play(storyTrack(story, lang, { phone: true }))}
          >
            Phone voice
          </TrackButton>
        )}
        <Button
          size="sm"
          variant="outline"
          aria-pressed={isLiked}
          aria-label="Like"
          disabled={toggleLike.isPending}
          className="aria-pressed:border-like aria-pressed:bg-like aria-pressed:text-white dark:aria-pressed:text-[#1a0a10]"
          onClick={like}
        >
          <Heart fill="currentColor" /> <span>{story.likes || 0}</span>
        </Button>
      </div>
    </article>
  );
}

export function StoryCardSkeleton() {
  return (
    <div aria-hidden className={cn(cardClasses, "grid min-h-[170px] content-start gap-3 p-[18px]")}>
      <div className="h-3.5 w-[55%] rounded-full bg-tint" />
      <div className="h-[70px] rounded-sm bg-tint" />
    </div>
  );
}
