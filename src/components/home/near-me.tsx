"use client";
import Link from "next/link";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PLACES } from "@/data/places";
import { distanceKm } from "@/data/places-extra";
import { placeHref } from "@/lib/routes";
import type { Place } from "@/types";

const NEAREST_COUNT = 3;
const FAR_FROM_LINE_KM = 60;
const LOCATION_TIMEOUT_MS = 10_000;

interface Nearby {
  place: Place;
  km: number;
}

const formatKm = (km: number) => (km < 1 ? "<1" : km.toFixed(1));

function nearestTo(point: { lat: number; lng: number }): Nearby[] {
  return PLACES.map((place) => ({ place, km: distanceKm(point, place) }))
    .filter((entry): entry is Nearby => entry.km !== null)
    .sort((a, b) => a.km - b.km)
    .slice(0, NEAREST_COUNT);
}

/** "You are here": the heritage places closest to the visitor. */
export function NearMe() {
  const [message, setMessage] = useState("Find the heritage places closest to you.");
  const [nearby, setNearby] = useState<Nearby[]>([]);

  const locate = () => {
    if (!navigator.geolocation) return setMessage("This browser cannot find your location.");
    setMessage("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const list = nearestTo({ lat: position.coords.latitude, lng: position.coords.longitude });
        const [closest] = list;
        if (!closest) return setMessage("Could not work out the distance right now.");
        setNearby(list);
        setMessage(
          closest.km > FAR_FROM_LINE_KM
            ? `You're about ${Math.round(closest.km)} km from the railway. Here's where the line is closest:`
            : `Closest to you: ${closest.place.name}, ${closest.km < 1 ? "less than 1 km" : `about ${closest.km.toFixed(1)} km`} away.`,
        );
      },
      (error) =>
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was blocked. You can still scan a QR code or pick a place."
            : "Could not get your location right now.",
        ),
      { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_MS },
    );
  };

  return (
    <Card>
      <h3 className="mb-2 flex items-center gap-1.5 text-xl font-bold">
        <MapPin className="size-5 text-tea" aria-hidden /> You are here
      </h3>
      <p className="my-2 text-sm text-muted-foreground" aria-live="polite">
        {message}
      </p>
      <Button size="sm" onClick={locate}>
        Find places near me
      </Button>
      {nearby.length > 0 && (
        <div className="mt-2.5 grid gap-1.5">
          {nearby.map(({ place, km }) => (
            <Link
              key={place.id}
              href={placeHref(place.id)}
              className="flex items-center justify-between rounded-sm border border-transparent bg-tint px-3 py-2.5 text-foreground no-underline transition-colors hover:border-edge-hover"
            >
              <b>{place.name}</b>
              <small className="font-bold text-muted-foreground">{formatKm(km)} km</small>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
