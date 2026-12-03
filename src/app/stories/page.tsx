import type { Metadata } from "next";
import { StoriesView } from "@/components/pages/stories-view";

export const metadata: Metadata = { title: "Community stories" };

export default function StoriesPage() {
  return <StoriesView />;
}
