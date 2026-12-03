"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { PLACES } from "@/data/places";
import { Section } from "@/components/shared/section";
import { useCommunityPlaces } from "@/hooks/use-stores";
import { PlaceView } from "./place-view";

const noSubscribe = () => () => {};

/**
 * How the visitor arrived (a QR code, or the in-app scanner). Read from the address in the browser
 * only, so the place page itself can be pre-rendered.
 */
function useArrivedBy() {
  const search = useSyncExternalStore(noSubscribe, () => location.search, () => "");
  const params = new URLSearchParams(search);
  return { qr: params.has("qr"), autoplay: params.has("auto") };
}

/** A built-in place (pre-rendered at /p/{id}). */
export function BuiltInPlace({ id }: { id: string }) {
  const arrivedBy = useArrivedBy();
  const place = PLACES.find((candidate) => candidate.id === id);
  if (!place) return <PlaceNotFound />;
  return <PlaceView key={place.id} place={place} arrivedBy={arrivedBy} />;
}

/** A place added by the community (/place?id=c-…): known only once the list has loaded. */
export function CommunityPlace() {
  const params = useSearchParams();
  const arrivedBy = useArrivedBy();
  const places = useCommunityPlaces();
  const id = params.get("id") ?? "";
  const place = places.find((candidate) => candidate.id === id);
  if (!place) {
    return (
      <Section narrow>
        <h2>Loading this place…</h2>
        <p className="my-2 text-sm text-muted-foreground">
          If it doesn&apos;t appear, it may still be waiting for approval by our team.
        </p>
        <Link href="/">Back to the route</Link>
      </Section>
    );
  }
  return <PlaceView key={place.id} place={place} arrivedBy={arrivedBy} />;
}

export function PlaceNotFound() {
  return (
    <Section narrow>
      <h2>Place not found</h2>
      <Link href="/">Back to the route</Link>
    </Section>
  );
}
