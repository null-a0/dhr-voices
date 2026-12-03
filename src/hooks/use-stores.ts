"use client";
// React views of the app's small external stores.
import { useMemo, useSyncExternalStore } from "react";
import { authStore, isAdminUser } from "@/services/firebase/auth";
import { journeyStore } from "@/services/journey";
import { communityPlacesStore } from "@/services/places/community-places";
import { PLACES } from "@/data/places";
import { player } from "@/services/audio/player";
import { preferencesStore } from "@/services/preferences";
import { toastStore } from "@/services/toast";

const SIGNED_OUT = { user: null, ready: false };

export const usePlayer = () => useSyncExternalStore(player.subscribe, player.getState, player.getServerState);

export function useAuth() {
  const state = useSyncExternalStore(authStore.subscribe, authStore.get, () => SIGNED_OUT);
  return { ...state, isAdmin: isAdminUser(state.user) };
}

export const usePreferences = () =>
  useSyncExternalStore(preferencesStore.subscribe, preferencesStore.get, preferencesStore.getServer);

export const useJourney = () => useSyncExternalStore(journeyStore.subscribe, journeyStore.get, journeyStore.getServer);

export const useToast = () => useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.getServer);

/** Places added by the community (approved). */
export const useCommunityPlaces = () =>
  useSyncExternalStore(communityPlacesStore.subscribe, communityPlacesStore.get, communityPlacesStore.getServer);

/** Built-in and community places together. */
export function useAllPlaces() {
  const community = useCommunityPlaces();
  return useMemo(() => [...PLACES, ...community], [community]);
}

const subscribeOnline = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

export const useOnline = () =>
  useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
