import { getAISuggestions } from "@/app/(app)/ai/actions";
import { getOrGenerateDailyBriefing, getOrGenerateWeeklyReview } from "@/app/(app)/briefing/actions";
import { AiClient } from "@/components/ai/ai-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "AI Intelligence | Orbit",
};

export default async function AiPage() {
  const [suggestions, daily, weekly] = await Promise.all([
    getAISuggestions(),
    getOrGenerateDailyBriefing(),
    getOrGenerateWeeklyReview(),
  ]);

  return <AiClient initialSuggestions={suggestions} initialDaily={daily} initialWeekly={weekly} />;
}
