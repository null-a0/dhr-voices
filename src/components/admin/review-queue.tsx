"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminPlaces } from "@/hooks/queries/use-admin";
import { useStoriesWithStatus } from "@/hooks/queries/use-stories";
import { errorMessage } from "@/lib/async";
import type { StoryStatus } from "@/types";
import { ReviewCard, placeNameFor } from "./review-card";

const TABS: { value: StoryStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export function ReviewQueue() {
  const [tab, setTab] = useState<StoryStatus>("pending");
  const queryClient = useQueryClient();
  const stories = useStoriesWithStatus(tab);
  const places = useAdminPlaces(true);
  const [finished, setFinished] = useState<Set<string>>(new Set());

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["stories"] });
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  const list = (stories.data ?? []).filter((story) => !finished.has(story.id));
  const placesById = places.data ?? {};

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2>Review stories</h2>
        <Tabs
          value={tab}
          onValueChange={(value) => {
            setTab(value as StoryStatus);
            setFinished(new Set());
          }}
        >
          <TabsList>
            {TABS.map((item) => (
              <TabsTrigger key={item.value} size="sm" value={item.value}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {stories.isPending ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : stories.isError ? (
        <p className="text-sm text-muted-foreground">Could not load: {errorMessage(stories.error)}. Check the admin email in firestore.rules.</p>
      ) : !list.length ? (
        <p className="text-muted-foreground">No {tab} stories.</p>
      ) : (
        <div className="grid gap-3.5">
          {list.map((story) => {
            const proposed = placesById[story.placeId];
            return (
              <ReviewCard
                key={story.id}
                story={story}
                tab={tab}
                proposedPlace={proposed && proposed.status !== "approved" ? proposed : null}
                placeName={placeNameFor(story, placesById)}
                onDone={() => {
                  setFinished((done) => new Set(done).add(story.id));
                  refresh();
                }}
              />
            );
          })}
        </div>
      )}
    </>
  );
}
