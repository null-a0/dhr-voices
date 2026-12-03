import type { Metadata } from "next";
import { Suspense } from "react";
import { AddStoryView } from "@/components/pages/add-story-view";

export const metadata: Metadata = { title: "Add your story" };

export default function AddStoryPage() {
  return (
    <Suspense>
      <AddStoryView />
    </Suspense>
  );
}
