"use client";
// Likes for a heritage story or one exact AI story (any language).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { connectFirebase } from "@/services/firebase/client";
import { repositories, type LikeState } from "@/services/repositories";
import { useAuth } from "@/hooks/use-stores";
import { queryKeys } from "./keys";

const NONE: LikeState = { count: 0, liked: false };

export function useTargetLikes(target: string | null) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  return useQuery({
    queryKey: queryKeys.likes(target ?? "", uid),
    queryFn: async () => {
      await connectFirebase();
      return repositories.likes.get(target!, uid);
    },
    enabled: !!target,
    placeholderData: NONE,
  });
}

export function useToggleTargetLike(target: string | null) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in with Google to like stories.");
      if (!target) throw new Error("Nothing to like yet.");
      return repositories.likes.toggle(target, user.uid);
    },
    onSuccess: (state) => {
      if (target) queryClient.setQueryData(queryKeys.likes(target, user?.uid ?? null), state);
    },
  });
}
