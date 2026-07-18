"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StreakDisplay } from "@/components/habits/streak-display";
import { deleteHabit, toggleHabitCell } from "@/app/(app)/habits/actions";
import { TIME_BLOCK_ICONS, TIME_BLOCK_LABELS } from "@/lib/time-blocks";
import type { HabitWithTableData } from "@/app/(app)/habits/actions";

interface HabitTrackerProps {
  habits: HabitWithTableData[];
}

const DAY_ABBRS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_ABBRS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseLocalDate(dateStr: string): Date {
  const p = dateStr.split("-").map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

function formatDayCell(dateStr: string): { abbr: string; label: string } {
  const d = parseLocalDate(dateStr);
  return {
    abbr: DAY_ABBRS[d.getDay()],
    label: `${MONTH_ABBRS[d.getMonth()]} ${d.getDate()}`,
  };
}

export function HabitTracker({ habits }: HabitTrackerProps) {
  const prevDays = habits.length > 0 ? habits[0].cells.slice(0, 7) : [];
  const recentDays = habits.length > 0 ? habits[0].cells.slice(7, 14) : [];

  const handleToggle = useCallback(async (habitId: string, date: string, currentCompleted: boolean) => {
    try {
      await toggleHabitCell(habitId, date, !currentCompleted);
    } catch {
      toast.error("Failed to update");
    }
  }, []);

  const handleDelete = useCallback(async (id: string, name: string) => {
    try {
      await deleteHabit(id, name);
      toast.success(`Deleted "${name}"`);
    } catch {
      toast.error("Failed to delete habit");
    }
  }, []);

  return (
    <div className="relative w-full overflow-auto rounded-none border shadow-sm">
      <table className="w-full caption-bottom text-sm bg-card">
        <colgroup>
          <col className="w-52" />
          <col span={7} className="w-[72px]" />
          <col span={7} className="w-[72px]" />
          <col className="w-20" />
        </colgroup>
        <thead>
          <tr className="border-b border-border bg-muted/30">
            <th
              rowSpan={2}
              className="h-12 px-4 text-left align-middle font-medium text-muted-foreground border-r border-border"
            >
              HABIT / CATEGORY
            </th>
            <th
              colSpan={7}
              className="h-10 px-2 text-center align-middle font-medium text-muted-foreground text-xs border-r border-border"
            >
              Previous 7 Days
            </th>
            <th
              colSpan={7}
              className="h-10 px-2 text-center align-middle font-medium text-muted-foreground text-xs border-r border-border"
            >
              Recent 7 Days
            </th>
            <th
              rowSpan={2}
              className="h-12 px-2 text-center align-middle font-medium text-muted-foreground text-xs"
            >
              Stats & Actions
            </th>
          </tr>
          <tr className="border-b border-border bg-muted/20">
            {[...prevDays, ...recentDays].map((cell) => {
              const info = formatDayCell(cell.date);
              return (
                <th
                  key={cell.date}
                  className="h-9 px-1 text-center align-middle text-[11px] font-medium text-muted-foreground border-r border-border last:border-r-0"
                >
                  <span>{info.abbr}</span>
                  <br />
                  <span className="text-[10px]">{info.label}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {habits.length === 0 ? (
            <tr>
              <td colSpan={16} className="h-32 text-center text-muted-foreground">
                No habits created yet
              </td>
            </tr>
          ) : (
            habits.map((habit) => {
              const blockIcon = TIME_BLOCK_ICONS[habit.time_block];
              const blockLabel = TIME_BLOCK_LABELS[habit.time_block];
              const color = habit.color || "#888";

              return (
                <tr
                  key={habit.id}
                  className="border-b border-border/50 transition-colors hover:bg-muted/10"
                  style={{ borderLeftColor: color, borderLeftWidth: "3px" }}
                >
                  <td className="p-3 align-middle border-r border-border/30">
                    <div className="font-medium text-foreground truncate max-w-[180px]">
                      {habit.name}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {blockIcon} {blockLabel}
                    </div>
                  </td>
                  {habit.cells.map((cell) => {
                    const d = parseLocalDate(cell.date);
                    const weekday = d.getDay();
                    const scheduled = habit.days_of_week.includes(weekday);

                    return (
                      <td
                        key={cell.date}
                        className="p-0 text-center align-middle border-r border-border/30 h-14"
                      >
                        {scheduled ? (
                          <button
                            type="button"
                            onClick={() => handleToggle(habit.id, cell.date, cell.completed)}
                            className="size-full flex items-center justify-center transition-colors hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                          >
                            {cell.completed ? (
                              <span className="flex items-center justify-center size-6 rounded-none bg-primary/15 text-primary">
                                <Check className="size-3.5 stroke-[3]" />
                              </span>
                            ) : cell.skipped ? (
                              <span className="size-2 rounded-none bg-muted-foreground/30" />
                            ) : (
                              <span className="size-2 rounded-none border border-border" />
                            )}
                          </button>
                        ) : (
                          <span className="text-muted-foreground/20 text-[10px]">&mdash;</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="p-0 align-middle w-20">
                    <div className="flex flex-col items-center justify-center h-full">
                      <div className="flex-1 flex items-center justify-center w-full border-b border-border/30">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:text-destructive"
                          onClick={() => handleDelete(habit.id, habit.name)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <div className="flex-1 flex items-center justify-center w-full">
                        <StreakDisplay count={habit.streak} />
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
