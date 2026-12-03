"use client";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useTrackState } from "@/hooks/use-track-state";

/** A button that starts a track and shows whether that track is loading or playing. */
export function TrackButton({ trackKey, ...props }: ButtonProps & { trackKey: string }) {
  const { loading, playing } = useTrackState(trackKey);
  return <Button data-playing={playing || undefined} loading={loading} {...props} />;
}
