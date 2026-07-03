"use client";

import { Eye, EyeOff, Focus, Sparkles, ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { toDateString } from "@/lib/time-blocks";

export interface DailyFlowFilters {
  hideHabits: boolean;
  hideTasks: boolean;
  hideCompleted: boolean;
  hideRolledOver: boolean;
  focusMode: boolean;
}

interface DailyFlowHeaderProps {
  filters: DailyFlowFilters;
  onChange: (filters: DailyFlowFilters) => void;
  completedStats: { done: number; total: number };
  currentDate: string;
}

export function DailyFlowHeader({ filters, onChange, completedStats, currentDate }: DailyFlowHeaderProps) {
  const router = useRouter();
  const toggle = (key: keyof DailyFlowFilters) => {
    onChange({ ...filters, [key]: !filters[key] });
  };

  const pct = completedStats.total > 0 ? Math.round((completedStats.done / completedStats.total) * 100) : 0;

  const handlePrevDay = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 1);
    router.push(`/?date=${toDateString(d)}`);
  };

  const handleNextDay = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 1);
    router.push(`/?date=${toDateString(d)}`);
  };

  const handleToday = () => {
    router.push(`/`);
  };

  const isToday = currentDate === toDateString();
  const dateObj = new Date(currentDate);
  const dateStrDisplay = isToday ? "Today" : dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <div className="flex flex-col gap-4 border-b pb-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Daily Flow</h1>
            <div className="flex items-center bg-muted rounded-lg overflow-hidden border">
              <button onClick={handlePrevDay} className="px-2 py-1 hover:bg-background transition-colors border-r" aria-label="Previous Day">
                <ChevronLeft className="size-4 text-muted-foreground" />
              </button>
              <button onClick={handleToday} className="px-3 py-1 hover:bg-background transition-colors text-xs font-semibold" aria-label="Go to Today">
                {dateStrDisplay}
              </button>
              <button onClick={handleNextDay} className="px-2 py-1 hover:bg-background transition-colors border-l" aria-label="Next Day">
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Execute your day block by block. AI assists, humans decide.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-secondary/50 px-3.5 py-2 rounded-xl border border-border/50 self-start sm:self-auto">
          <div className="flex flex-col">
            <span className="text-xs font-medium text-muted-foreground">Today's Progress</span>
            <span className="text-sm font-bold text-foreground">
              {completedStats.done} / {completedStats.total} ({pct}%)
            </span>
          </div>
          <div className="w-20 bg-muted rounded-full h-2 overflow-hidden">
            <div
              className="bg-primary h-full transition-all duration-500 rounded-full"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          variant={filters.focusMode ? "default" : "outline"}
          size="sm"
          onClick={() => toggle("focusMode")}
          className="gap-1.5 font-medium shadow-sm min-h-10 md:min-h-7"
        >
          <Focus className="size-3.5" />
          <span>Focus Mode</span>
        </Button>

        <Button
          variant={filters.hideCompleted ? "secondary" : "ghost"}
          size="sm"
          onClick={() => toggle("hideCompleted")}
          className="gap-1.5 text-xs min-h-10 md:min-h-7"
        >
          {filters.hideCompleted ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          <span>{filters.hideCompleted ? "Completed Hidden" : "Hide Completed"}</span>
        </Button>

        <Button
          variant={filters.hideHabits ? "secondary" : "ghost"}
          size="sm"
          onClick={() => toggle("hideHabits")}
          className="gap-1.5 text-xs min-h-10 md:min-h-7"
        >
          <span>{filters.hideHabits ? "Show Habits" : "Hide Habits"}</span>
        </Button>

        <Button
          variant={filters.hideTasks ? "secondary" : "ghost"}
          size="sm"
          onClick={() => toggle("hideTasks")}
          className="gap-1.5 text-xs min-h-10 md:min-h-7"
        >
          <span>{filters.hideTasks ? "Show Tasks" : "Hide Tasks"}</span>
        </Button>

        <Button
          variant={filters.hideRolledOver ? "secondary" : "ghost"}
          size="sm"
          onClick={() => toggle("hideRolledOver")}
          className="gap-1.5 text-xs min-h-10 md:min-h-7"
        >
          <span>{filters.hideRolledOver ? "Rolled Over Hidden" : "Hide Rolled Over"}</span>
        </Button>
      </div>
    </div>
  );
}
