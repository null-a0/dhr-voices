"use client";
import { usePlayer } from "@/hooks/use-stores";

/**
 * The state of the track a button starts: buttons show a spinner while their voice loads and a
 * yellow ring while it plays.
 */
export function useTrackState(key: string | null) {
  const { track, status } = usePlayer();
  const mine = !!key && track?.key === key;
  return {
    mine,
    loading: mine && status === "loading",
    playing: mine && status === "playing",
  };
}
