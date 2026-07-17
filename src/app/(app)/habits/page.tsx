import { getHabitsWithTableData } from "@/app/(app)/habits/actions";
import { HabitTracker } from "@/app/(app)/habits/habit-tracker";

export const metadata = {
  title: "Habits | Orbit",
};

export default async function HabitsPage() {
  const habits = await getHabitsWithTableData();
  return <HabitTracker habits={habits} />;
}
