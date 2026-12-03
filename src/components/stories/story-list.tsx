"use client";
import { useLikedStoryIds } from "@/hooks/queries/use-stories";
import type { LangCode, Story } from "@/types";
import { StoryCard, StoryCardSkeleton } from "./story-card";

export const storyGrid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,360px),1fr))] gap-3.5";

interface StoryListProps {
  stories: Story[] | undefined;
  lang: LangCode;
  empty: string;
  loading?: boolean;
}

export function StoryList({ stories, lang, empty, loading = false }: StoryListProps) {
  const liked = useLikedStoryIds();
  if (loading || !stories) {
    return (
      <div className={storyGrid} aria-busy="true">
        <span className="sr-only">Loading stories…</span>
        {[0, 1, 2].map((index) => (
          <StoryCardSkeleton key={index} />
        ))}
      </div>
    );
  }
  if (!stories.length) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <div className={storyGrid}>
      {stories.map((story) => (
        <StoryCard key={story.id} story={story} lang={lang} liked={liked.has(story.id)} />
      ))}
    </div>
  );
}
