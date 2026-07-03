import { CalendarClient } from "@/components/calendar/calendar-client";
import { getAllTasksForKanban, getCategoryTree } from "@/app/(app)/tasks/actions";
import { getHabits } from "@/app/(app)/habits/actions";

export const metadata = {
  title: "Calendar | Orbit",
};

export default async function CalendarPage() {
  const [categories, allTasks, habits] = await Promise.all([
    getCategoryTree(),
    getAllTasksForKanban(), // Includes task_occurrences
    getHabits() // Includes habit_occurrences
  ]);

  return <CalendarClient categories={categories} allTasks={allTasks} habits={habits} />;
}
