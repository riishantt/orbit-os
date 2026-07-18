"use client";

import { useState } from "react";
import { toast } from "sonner";
import { TaskCard } from "@/components/tasks/task-card";
import { updateTaskCategory } from "@/app/(app)/tasks/actions";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";

interface TaskKanbanViewProps {
  categories: CategoryTreeItem[];
  tasks: any[];
}

export function TaskKanbanView({ categories, tasks }: TaskKanbanViewProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData("text/plain", taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetCategoryId: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain") || draggedTaskId;
    if (!taskId) return;

    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.category_id === targetCategoryId) return;

    try {
      await updateTaskCategory(taskId, targetCategoryId);
      toast.success("Task moved to new category");
    } catch (err) {
      toast.error("Failed to move task");
    } finally {
      setDraggedTaskId(null);
    }
  };

  if (categories.length === 0) {
    return <div className="text-sm text-muted-foreground">No categories created yet.</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-6 overflow-x-auto">
      {categories.map((cat) => {
        const catTasks = tasks.filter((t) => t.category_id === cat.id);
        const catColor = cat.color || "#888";

        return (
          <div
            key={cat.id}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, cat.id)}
            className="flex flex-col gap-3 rounded-none border border-border/60 bg-muted/30 p-3 min-w-0 sm:min-w-[280px]"
          >
            <div
              className="flex items-center justify-between pb-2 border-b border-border/50 font-semibold text-sm"
              style={{ borderTopColor: catColor, borderTopWidth: "3px" }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="size-2.5 rounded-none"
                  style={{ backgroundColor: catColor }}
                />
                <span>{cat.name}</span>
              </div>
              <span className="text-xs font-mono text-muted-foreground bg-background px-2 py-0.5 rounded">
                {catTasks.length}
              </span>
            </div>

            <div className="flex flex-col gap-2 min-h-[150px]">
              {catTasks.map((task) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, task.id)}
                  className="cursor-move"
                >
                  <TaskCard task={task} />
                </div>
              ))}
              {catTasks.length === 0 && (
                <div className="flex items-center justify-center h-24 border border-dashed border-border/40 rounded-none text-xs text-muted-foreground/60">
                  Drop tasks here
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
