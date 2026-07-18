"use client";

import { Empty } from "@/components/ui/empty";
import { HabitCard } from "@/components/habits/habit-card";
import { AddHabitModal } from "@/components/habits/add-habit-modal";
import { TIME_BLOCK_ORDER, TIME_BLOCK_LABELS, TIME_BLOCK_ICONS } from "@/lib/time-blocks";
import type { HabitWithStreak } from "@/app/(app)/habits/actions";

interface HabitsClientProps {
  habits: HabitWithStreak[];
}

export function HabitsClient({ habits }: HabitsClientProps) {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Habits</h1>
          <p className="text-sm text-muted-foreground">
            Build consistent routines across your day and maintain continuous completion streaks.
          </p>
        </div>

        <AddHabitModal />
      </div>

      {habits.length === 0 ? (
        <Empty className="py-16 border rounded-none bg-card/40">
          <div className="flex flex-col items-center text-center gap-2 max-w-sm">
            <h3 className="font-semibold text-lg text-foreground">No habits created yet</h3>
            <p className="text-sm text-muted-foreground">
              Define daily or weekly routines that will automatically populate into your Daily Flow.
            </p>
            <div className="mt-2">
              <AddHabitModal />
            </div>
          </div>
        </Empty>
      ) : (
        <div className="flex flex-col gap-8">
          {TIME_BLOCK_ORDER.map((block) => {
            const blockHabits = habits.filter((h) => h.time_block === block);
            if (blockHabits.length === 0) return null;

            return (
              <div key={block} className="flex flex-col gap-3">
                <div className="flex items-center gap-2 text-base font-semibold border-b border-border/50 pb-2">
                  <span>{TIME_BLOCK_ICONS[block]}</span>
                  <span>{TIME_BLOCK_LABELS[block]} Habits</span>
                  <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded ml-1">
                    {blockHabits.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {blockHabits.map((habit) => (
                    <HabitCard key={habit.id} habit={habit} />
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
