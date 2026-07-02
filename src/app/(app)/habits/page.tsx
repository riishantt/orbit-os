import { getHabitsWithStreaks } from "@/app/(app)/habits/actions";
import { HabitsClient } from "@/components/habits/habits-client";

export const metadata = {
  title: "Habits | Orbit",
};

export default async function HabitsPage() {
  const habits = await getHabitsWithStreaks();
  return <HabitsClient habits={habits} />;
}
