"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Mic, Play } from "lucide-react";
import { StoryList } from "@/components/stories/story-list";
import { Section, SectionHeading } from "@/components/shared/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useApprovedStories } from "@/hooks/queries/use-stories";
import { useAllPlaces, usePreferences } from "@/hooks/use-stores";
import { langName } from "@/lib/languages";
import { player } from "@/services/audio/player";
import { storyTrack } from "@/services/stories/community-stories";
import { toast } from "@/services/toast";

type SortOrder = "new" | "likes";

export function StoriesView() {
  const { data, isPending } = useApprovedStories();
  const { listenLang } = usePreferences();
  const places = useAllPlaces();
  const [placeId, setPlaceId] = useState("");
  const [sort, setSort] = useState<SortOrder>("new");

  const stories = useMemo(() => {
    const list = (data ?? []).filter((story) => !placeId || story.placeId === placeId);
    return sort === "likes" ? [...list].sort((a, b) => (b.likes || 0) - (a.likes || 0)) : list;
  }, [data, placeId, sort]);

  const playAll = () => {
    if (!stories.length) return toast("No stories to play.");
    player.playQueue(stories.map((story) => storyTrack(story, listenLang)));
  };

  return (
    <Section>
      <SectionHeading
        title="Community stories"
        sub="Memories from locals, railway workers and visitors, reviewed by our team before they appear."
      >
        <Link href="/add" className={buttonVariants()}>
          <Mic /> Add your story
        </Link>
      </SectionHeading>
      <div className="mb-[18px] flex flex-wrap items-end gap-3">
        <Label className="min-w-[180px] text-[13px]">
          Place
          <NativeSelect value={placeId} onChange={(event) => setPlaceId(event.target.value)}>
            <option value="">All places</option>
            {places.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </NativeSelect>
        </Label>
        <Label className="min-w-[180px] text-[13px]">
          Sort
          <NativeSelect value={sort} onChange={(event) => setSort(event.target.value as SortOrder)}>
            <option value="new">Newest</option>
            <option value="likes">Most liked</option>
          </NativeSelect>
        </Label>
        <Button variant="tea" onClick={playAll}>
          <Play fill="currentColor" /> Play all in {langName(listenLang)}
        </Button>
      </div>
      <StoryList stories={isPending ? undefined : stories} loading={isPending} lang={listenLang} empty="No stories here yet." />
    </Section>
  );
}
