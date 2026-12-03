import type { Metadata } from "next";
import { Suspense } from "react";
import { CommunityPlace } from "@/components/place/place-route";

export const metadata: Metadata = { title: "A place added by the community" };

export default function CommunityPlacePage() {
  return (
    <Suspense>
      <CommunityPlace />
    </Suspense>
  );
}
