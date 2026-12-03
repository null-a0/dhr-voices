import type { Metadata } from "next";
import { PLACES } from "@/data/places";
import { firstSentence } from "@/lib/text";
import { BuiltInPlace } from "@/components/place/place-route";

/** Only the built-in places exist at build time; community places use /place?id=. */
export const dynamicParams = false;

export function generateStaticParams() {
  return PLACES.map((place) => ({ id: place.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const place = PLACES.find((candidate) => candidate.id === id);
  if (!place) return {};
  return { title: place.name, description: firstSentence(place.story) };
}

export default async function PlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BuiltInPlace id={id} />;
}
