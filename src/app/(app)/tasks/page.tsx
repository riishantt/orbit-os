import { getCategoryTree, getAllTasksForKanban } from "@/app/(app)/tasks/actions";
import { TasksClient } from "@/components/tasks/tasks-client";

export const metadata = {
  title: "Tasks | Orbit",
};

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };

export default async function TasksPage(props: Props) {
  const params = await props.searchParams;
  const date = typeof params.date === "string" ? params.date : undefined;
  
  const [categories, allTasks] = await Promise.all([
    getCategoryTree(),
    getAllTasksForKanban(), // Loads both active and archived; TasksClient filters client-side
  ]);

  return <TasksClient categories={categories} allTasks={allTasks} selectedDate={date} />;
}
