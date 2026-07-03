import { Suspense } from "react";
import { getLearningResources } from "@/app/(app)/learning/actions";
import { LearningClient } from "@/components/learning/learning-client";

export const metadata = {
  title: "Learning | Orbit",
  description: "Track playlists, courses, and research papers, and auto-schedule video units into Daily Flow.",
};

export default async function LearningPage() {
  const resources = await getLearningResources();

  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading Learning Goals...</div>}>
      <LearningClient resources={resources} />
    </Suspense>
  );
}
