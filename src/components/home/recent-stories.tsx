"use client";
import Link from "next/link";
import { Mic } from "lucide-react";
import { StoryList } from "@/components/stories/story-list";
import { buttonVariants } from "@/components/ui/button";
import { useApprovedStories } from "@/hooks/queries/use-stories";
import { usePreferences } from "@/hooks/use-stores";

const RECENT_COUNT = 3;

export function RecentStories() {
  const { data, isPending } = useApprovedStories();
  const { listenLang } = usePreferences();
  return (
    <>
      <StoryList
        stories={data?.slice(0, RECENT_COUNT)}
        loading={isPending}
        lang={listenLang}
        empty="No approved stories yet. Be the first to add one!"
      />
      <p className="mt-4 flex flex-wrap gap-2.5">
        <Link href="/stories" className={buttonVariants({ variant: "outline" })}>
          All community stories
        </Link>
        <Link href="/add" className={buttonVariants()}>
          <Mic /> Add your story
        </Link>
      </p>
    </>
  );
}
