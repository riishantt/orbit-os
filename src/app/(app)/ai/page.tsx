import { getAISuggestions } from "@/app/(app)/ai/actions";
import { AiClient } from "@/components/ai/ai-client";

export const metadata = {
  title: "AI Intelligence | Orbit",
};

export default async function AiPage() {
  const suggestions = await getAISuggestions();

  return <AiClient initialSuggestions={suggestions} />;
}
