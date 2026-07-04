import { getSystems } from "@/app/(app)/systems/actions";
import { SystemsClient } from "@/components/systems/systems-client";

export const metadata = {
  title: "Systems | Orbit",
  description: "Repeatable checklists and systems for recipes, guides, and workflows.",
};

export default async function SystemsPage() {
  const systems = await getSystems();

  return <SystemsClient initialSystems={systems} />;
}
