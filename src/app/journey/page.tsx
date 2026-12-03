import type { Metadata } from "next";
import { JourneyView } from "@/components/pages/journey-view";

export const metadata: Metadata = { title: "My journey" };

export default function JourneyPage() {
  return <JourneyView />;
}
