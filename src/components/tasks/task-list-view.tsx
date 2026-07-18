"use client";

import { Empty } from "@/components/ui/empty";
import { TaskCard } from "@/components/tasks/task-card";

interface TaskListViewProps {
  tasks: any[];
}

export function TaskListView({ tasks }: TaskListViewProps) {
  if (tasks.length === 0) {
    return (
      <Empty className="py-12 border rounded-none bg-card/40">
        <div className="flex flex-col items-center text-center gap-1">
          <h4 className="font-semibold text-foreground">No tasks found</h4>
          <p className="text-sm text-muted-foreground">
            No tasks match the selected category path or filter.
          </p>
        </div>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {tasks.map((task) => (
        <TaskCard key={task.id} task={task} />
      ))}
    </div>
  );
}
