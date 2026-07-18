"use client";

import { useState } from "react";
import { LayoutList, Columns3, Archive, ChevronLeft, ChevronRight, Loader2, Calendar as CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { toDateString } from "@/lib/time-blocks";
import { CategoryPicker } from "@/components/tasks/category-picker";
import { TaskListView } from "@/components/tasks/task-list-view";
import { TaskKanbanView } from "@/components/tasks/task-kanban-view";
import { AddTaskModal } from "@/components/tasks/add-task-modal";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";

interface TasksClientProps {
  categories: CategoryTreeItem[];
  allTasks: any[];
  selectedDate?: string;
}

export function TasksClient({ categories, allTasks, selectedDate }: TasksClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [view, setView] = useState<"column" | "kanban">("column");
  const [showArchived, setShowArchived] = useState(false);

  // 3-level Category drill-down state.
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [selectedSubcatId, setSelectedSubcatId] = useState<string | null>(null);
  const [selectedSubSubcatId, setSelectedSubSubcatId] = useState<string | null>(null);

  const effectiveDate = selectedDate === "all" ? undefined : (selectedDate || toDateString());

  const handlePrevDay = () => {
    startTransition(() => {
      const d = effectiveDate ? new Date(effectiveDate) : new Date();
      d.setDate(d.getDate() - 1);
      router.push(`/tasks?date=${toDateString(d)}`);
    });
  };

  const handleNextDay = () => {
    startTransition(() => {
      const d = effectiveDate ? new Date(effectiveDate) : new Date();
      d.setDate(d.getDate() + 1);
      router.push(`/tasks?date=${toDateString(d)}`);
    });
  };

  const handleToday = () => {
    setCalendarOpen(false);
    startTransition(() => {
      router.push(`/tasks`);
    });
  };

  const handleDateSelect = (d: Date | undefined) => {
    if (!d) return;
    setCalendarOpen(false);
    startTransition(() => {
      router.push(`/tasks?date=${toDateString(d)}`);
    });
  };

  const clearDate = () => {
    startTransition(() => {
      router.push(`/tasks?date=all`);
    });
  };

  const displayDateObj = effectiveDate ? new Date(effectiveDate) : new Date();
  const adjustedDisplayDateObj = new Date(displayDateObj.getTime() + displayDateObj.getTimezoneOffset() * 60000);
  const isToday = effectiveDate === toDateString();
  const dateStrDisplay = isToday ? "Today" : effectiveDate ? adjustedDisplayDateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : "All Time";

  // Filter tasks
  const filteredTasks = allTasks.filter((task) => {
    if (task.archived !== showArchived) return false;
    if (selectedCatId && task.category_id !== selectedCatId) return false;
    if (selectedSubcatId && task.subcategory_id !== selectedSubcatId) return false;
    if (selectedSubSubcatId && task.sub_subcategory_id !== selectedSubSubcatId) return false;
    if (effectiveDate && (!task.task_occurrences || !task.task_occurrences.some((o: any) => o.date === effectiveDate))) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Tasks</h1>
            <div className="flex items-center bg-muted rounded-none overflow-hidden border">
              <button disabled={isPending} onClick={handlePrevDay} className="px-2 py-1 hover:bg-background transition-colors border-r disabled:opacity-50" aria-label="Previous Day">
                <ChevronLeft className="size-4 text-muted-foreground" />
              </button>
              
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger disabled={isPending} className="px-3 py-1 hover:bg-background transition-colors text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50" aria-label="Select Date">
                  {isPending && <Loader2 className="size-3 animate-spin text-muted-foreground" />}
                  {dateStrDisplay}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="center">
                  <Calendar
                    mode="single"
                    selected={adjustedDisplayDateObj}
                    onSelect={handleDateSelect}
                    autoFocus
                  />
                  <div className="p-2 border-t flex flex-col gap-2">
                    <Button variant="ghost" size="sm" onClick={handleToday} className="w-full text-xs">
                      Go to Today
                    </Button>
                    <Button variant="ghost" size="sm" onClick={clearDate} className="w-full text-xs text-muted-foreground">
                      View All Time
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              <button disabled={isPending} onClick={handleNextDay} className="px-2 py-1 hover:bg-background transition-colors border-l disabled:opacity-50" aria-label="Next Day">
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>

              {effectiveDate && (
                <button disabled={isPending} onClick={clearDate} className="px-2 py-1 hover:bg-destructive/10 hover:text-destructive transition-colors border-l text-muted-foreground disabled:opacity-50" title="Clear Date Filter">
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>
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

          <div className="flex items-center border rounded-none p-0.5 bg-muted/40">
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
