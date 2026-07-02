"use client";

import { useState } from "react";
import { LayoutList, Columns3, Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CategoryPicker } from "@/components/tasks/category-picker";
import { TaskListView } from "@/components/tasks/task-list-view";
import { TaskKanbanView } from "@/components/tasks/task-kanban-view";
import { AddTaskModal } from "@/components/tasks/add-task-modal";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";

interface TasksClientProps {
  categories: CategoryTreeItem[];
  allTasks: any[];
}

export function TasksClient({ categories, allTasks }: TasksClientProps) {
  const [view, setView] = useState<"column" | "kanban">("column");
  const [showArchived, setShowArchived] = useState(false);

  // 3-level Category drill-down state. Defaults to null (no filter, every
  // category's tasks visible) — defaulting this to categories[0] previously
  // made tasks in any other category silently disappear from both the list
  // and Kanban views. Removing the "All Categories" *option* just means
  // there's no button to explicitly return to this state after narrowing.
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [selectedSubcatId, setSelectedSubcatId] = useState<string | null>(null);
  const [selectedSubSubcatId, setSelectedSubSubcatId] = useState<string | null>(null);

  // Filter tasks
  const filteredTasks = allTasks.filter((task) => {
    if (task.archived !== showArchived) return false;
    if (selectedCatId && task.category_id !== selectedCatId) return false;
    if (selectedSubcatId && task.subcategory_id !== selectedSubcatId) return false;
    if (selectedSubSubcatId && task.sub_subcategory_id !== selectedSubSubcatId) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Tasks</h1>
          <p className="text-sm text-muted-foreground">
            Manage your action items across categories and schedule them into your daily flow.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={showArchived ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
            className="gap-1.5 min-h-10 md:min-h-8"
          >
            <Archive className="size-3.5" />
            <span>{showArchived ? "Showing Archived" : "Archive"}</span>
          </Button>

          <div className="flex items-center border rounded-md p-0.5 bg-muted/40">
            <button
              type="button"
              onClick={() => setView("column")}
              aria-label="Column view"
              className={cn(
                "flex items-center gap-1 min-h-10 md:min-h-7 px-3 md:px-2.5 rounded text-xs font-medium transition-all",
                view === "column"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutList className="size-3.5" />
              <span className="hidden sm:inline">Column</span>
            </button>
            <button
              type="button"
              onClick={() => setView("kanban")}
              aria-label="Kanban view"
              className={cn(
                "flex items-center gap-1 min-h-10 md:min-h-7 px-3 md:px-2.5 rounded text-xs font-medium transition-all",
                view === "kanban"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Columns3 className="size-3.5" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
          </div>

          <AddTaskModal categories={categories} />
        </div>
      </div>

      {/* Category Drill-Down Picker (only relevant in column view or filtering) */}
      {view === "column" && (
        <CategoryPicker
          categories={categories}
          selectedCategoryId={selectedCatId}
          selectedSubcategoryId={selectedSubcatId}
          selectedSubSubcategoryId={selectedSubSubcatId}
          onSelectCategory={(id) => {
            setSelectedCatId(id);
            setSelectedSubcatId(null);
            setSelectedSubSubcatId(null);
          }}
          onSelectSubcategory={(id) => {
            setSelectedSubcatId(id);
            setSelectedSubSubcatId(null);
          }}
          onSelectSubSubcategory={(id) => setSelectedSubSubcatId(id)}
        />
      )}

      {/* Main View Area */}
      {view === "column" ? (
        <TaskListView tasks={filteredTasks} />
      ) : (
        <TaskKanbanView categories={categories} tasks={filteredTasks} />
      )}
    </div>
  );
}
