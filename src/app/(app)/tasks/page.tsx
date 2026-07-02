import { getCategoryTree, getAllTasksForKanban } from "@/app/(app)/tasks/actions";
import { TasksClient } from "@/components/tasks/tasks-client";

export const metadata = {
  title: "Tasks | Orbit",
};

export default async function TasksPage() {
  const [categories, allTasks] = await Promise.all([
    getCategoryTree(),
    getAllTasksForKanban(true), // Load both active and archived for instant client-side toggling
  ]);

  return <TasksClient categories={categories} allTasks={allTasks} />;
}
