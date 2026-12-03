"use client";
import { useQuery } from "@tanstack/react-query";
import { connectFirebase } from "@/services/firebase/client";
import { heritageTranslations } from "@/services/places/heritage-translations";
import { repositories } from "@/services/repositories";
import type { CommunityPlaceDoc } from "@/types";
import { queryKeys } from "./keys";

/** Every proposed place (any status), by id. */
export function useAdminPlaces(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.adminPlaces,
    queryFn: async (): Promise<Record<string, CommunityPlaceDoc>> => {
      await connectFirebase();
      const places = await repositories.places.listAll();
      return Object.fromEntries(places.map((place) => [place.id, place]));
    },
    enabled,
    staleTime: 0,
  });
}

export function useHeritageTranslations(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.heritageTranslations,
    queryFn: async () => {
      await connectFirebase();
      return heritageTranslations();
    },
    enabled,
  });
}
