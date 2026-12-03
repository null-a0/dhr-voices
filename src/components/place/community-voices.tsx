"use client";
import Link from "next/link";
import { Mic } from "lucide-react";
import { StoryList } from "@/components/stories/story-list";
import { buttonVariants } from "@/components/ui/button";
import { useApprovedStories } from "@/hooks/queries/use-stories";
import { usePreferences } from "@/hooks/use-stores";
import type { Place } from "@/types";

export function CommunityVoices({ place }: { place: Place }) {
  const { data, isPending } = useApprovedStories();
  const { listenLang } = usePreferences();
  const stories = data?.filter((story) => story.placeId === place.id);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2>Community voices at {place.name}</h2>
        <Link href={`/add?place=${encodeURIComponent(place.id)}`} className={buttonVariants()}>
          <Mic /> Add your story
        </Link>
      </div>
      <StoryList
        stories={stories}
        loading={isPending}
        lang={listenLang}
        empty={`No community stories for ${place.name} yet. Do you have a memory of this place?`}
      />
    </>
  );
}
