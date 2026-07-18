import { getOrGenerateDailyBriefing, getOrGenerateWeeklyReview } from "@/app/(app)/briefing/actions";
import { BriefingClient } from "@/components/briefing/briefing-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Briefing & Reviews | Orbit",
};

export default async function BriefingPage() {
  const [daily, weekly] = await Promise.all([
    getOrGenerateDailyBriefing(),
    getOrGenerateWeeklyReview(),
  ]);

  return <BriefingClient initialDaily={daily} initialWeekly={weekly} />;
}
