import { CalendarClient } from "@/components/calendar/calendar-client";
import { getAllTasksForKanban, getCategoryTree } from "@/app/(app)/tasks/actions";
import { getHabitsWithStreaks } from "@/app/(app)/habits/actions";

export const metadata = {
  title: "Calendar | Orbit",
};

export default async function CalendarPage() {
  const [categories, allTasks, habits] = await Promise.all([
    getCategoryTree(),
    getAllTasksForKanban(), // Includes task_occurrences
    getHabitsWithStreaks() // Includes habit_occurrences
  ]);

  return <CalendarClient categories={categories} allTasks={allTasks} habits={habits} />;
}
