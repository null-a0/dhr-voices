"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { connectFirebase } from "@/services/firebase/client";
import { repositories } from "@/services/repositories";
import { approvedStories } from "@/services/stories/community-stories";
import { likedOnDevice, rememberLike } from "@/services/stories/liked-stories";
import { useAuth } from "@/hooks/use-stores";
import type { Story, StoryStatus } from "@/types";
import { queryKeys } from "./keys";

/** Approved community stories, newest first. Empty while offline with nothing cached. */
export function useApprovedStories() {
  return useQuery({
    queryKey: queryKeys.stories("approved"),
    queryFn: async () => {
      await connectFirebase();
      return approvedStories();
    },
  });
}

/** Admin: stories with any status. Errors are shown (usually a missing admin rule). */
export function useStoriesWithStatus(status: StoryStatus, enabled = true) {
  return useQuery({
    queryKey: queryKeys.stories(status),
    queryFn: async () => {
      await connectFirebase();
      return repositories.stories.list(status);
    },
    enabled,
    staleTime: 0,
  });
}

/** The stories this account liked (remembered on the device). */
export function useLikedStoryIds() {
  const { user } = useAuth();
  return likedOnDevice(user?.uid ?? null);
}

/** One like per account; updates the like count in every story list. */
export function useToggleStoryLike() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (story: Story) => {
      if (!user) throw new Error("Sign in with Google to like stories.");
      const result = await repositories.stories.toggleLike(story.id, user.uid);
      rememberLike(user.uid, story.id, result.liked);
      return { storyId: story.id, ...result };
    },
    onSuccess: ({ storyId, likes }) => {
      queryClient.setQueriesData<Story[]>({ queryKey: ["stories"] }, (list) =>
        list?.map((story) => (story.id === storyId ? { ...story, likes } : story)),
      );
    },
  });
}
