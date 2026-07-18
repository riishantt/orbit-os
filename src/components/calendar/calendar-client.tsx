"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, LayoutList, Calendar as CalendarIcon, CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toDateString } from "@/lib/time-blocks";
import Link from "next/link";
import { AddTaskModal } from "@/components/tasks/add-task-modal";

export function CalendarClient({ categories, allTasks, habits }: any) {
  const [view, setView] = useState<"month" | "list">("month");
  const [currentDate, setCurrentDate] = useState(new Date());

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };
  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };
  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const monthName = currentDate.toLocaleString("default", { month: "long" });

  const getEventsForDate = (dateStr: string) => {
    const events: any[] = [];
    allTasks.forEach((task: any) => {
      task.task_occurrences?.forEach((occ: any) => {
        if (occ.date === dateStr) {
          events.push({ type: "task", item: task, occ });
        }
      });
    });
    habits.forEach((habit: any) => {
      habit.habit_occurrences?.forEach((occ: any) => {
        if (occ.date === dateStr) {
          events.push({ type: "habit", item: habit, occ });
        }
      });
    });
    return events;
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto min-h-[calc(100vh-4rem)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <CalendarIcon className="size-6 text-primary" />
            Calendar
          </h1>
          <p className="text-sm text-muted-foreground">
            View all your scheduled tasks and habits.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-muted rounded-none overflow-hidden border mr-2">
            <button onClick={handlePrevMonth} className="px-2 py-1 hover:bg-background transition-colors border-r">
              <ChevronLeft className="size-4 text-muted-foreground" />
            </button>
            <button onClick={handleToday} className="px-3 py-1 hover:bg-background transition-colors text-xs font-semibold">
              {monthName} {year}
            </button>
            <button onClick={handleNextMonth} className="px-2 py-1 hover:bg-background transition-colors border-l">
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          </div>

          <div className="flex items-center border rounded-none p-0.5 bg-muted/40 mr-2">
            <button
              onClick={() => setView("month")}
              className={cn(
                "flex items-center gap-1 px-3 py-1 rounded text-xs font-medium transition-all",
                view === "month" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="size-3.5" /> Month
            </button>
            <button
              onClick={() => setView("list")}
              className={cn(
                "flex items-center gap-1 px-3 py-1 rounded text-xs font-medium transition-all",
                view === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutList className="size-3.5" /> List
            </button>
          </div>
          
          <AddTaskModal categories={categories} />
        </div>
      </div>

      {view === "month" ? (
        <div className="border rounded-none bg-card overflow-hidden shadow-sm flex-1">
          <div className="grid grid-cols-7 border-b bg-muted/30">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="p-2 text-center text-xs font-semibold text-muted-foreground border-r last:border-0">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 auto-rows-[minmax(100px,1fr)]">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} className="border-r border-b bg-muted/10" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const d = i + 1;
              const dateStr = toDateString(new Date(year, month, d));
              const events = getEventsForDate(dateStr);
              const isToday = dateStr === toDateString();

              return (
                <div key={d} className={cn("border-r border-b p-1 flex flex-col gap-1 overflow-hidden hover:bg-muted/10 transition-colors group", isToday && "bg-primary/5")}>
                  <div className="flex items-center justify-between px-1">
                    <span className={cn("text-xs font-semibold", isToday ? "text-primary bg-primary/10 size-6 flex items-center justify-center rounded-none" : "text-muted-foreground")}>{d}</span>
                  </div>
                  <div className="flex flex-col gap-1 overflow-y-auto no-scrollbar pb-1 px-0.5">
                    {events.slice(0, 4).map((evt, idx) => (
                      <Link href={`/?date=${dateStr}`} key={idx} className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded truncate font-medium flex items-center gap-1",
                        evt.occ.completed_at ? "bg-muted text-muted-foreground line-through" :
                        evt.type === "habit" ? "bg-amber-500/10 text-amber-700" :
                        "bg-primary/10 text-primary"
                      )}>
                        {evt.occ.completed_at ? <CheckCircle2 className="size-2.5 shrink-0" /> : <Circle className="size-2.5 shrink-0" />}
                        <span className="truncate">{evt.item.name}</span>
                      </Link>
                    ))}
                    {events.length > 4 && (
                      <div className="text-[10px] text-muted-foreground px-1 font-medium">+{events.length - 4} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 max-w-4xl">
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = i + 1;
            const dateStr = toDateString(new Date(year, month, d));
            const events = getEventsForDate(dateStr);
            if (events.length === 0) return null;
            
            return (
              <div key={d} className="flex flex-col md:flex-row gap-4 py-4 border-b last:border-0">
                <div className="w-32 shrink-0 pt-1">
                  <div className="text-sm font-semibold">{new Date(year, month, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</div>
                </div>
                <div className="flex flex-col gap-2 flex-1">
                  {events.map((evt, idx) => (
                    <div key={idx} className={cn("flex items-center gap-3 p-3 rounded-none border bg-card", evt.occ.completed_at && "opacity-60")}>
                      {evt.occ.completed_at ? <CheckCircle2 className="size-4 text-muted-foreground" /> : <Circle className="size-4 text-primary" />}
                      <span className={cn("text-sm font-medium", evt.occ.completed_at && "line-through text-muted-foreground")}>{evt.item.name}</span>
                      <div className="ml-auto flex items-center gap-2">
                        <span className="text-xs text-muted-foreground capitalize">{evt.type}</span>
                        {evt.item.category?.name && (
                          <span className="text-[10px] px-2 py-0.5 rounded-none bg-muted whitespace-nowrap">{evt.item.category.name}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
