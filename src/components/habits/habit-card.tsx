"use client";

import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StreakDisplay } from "@/components/habits/streak-display";
import { EditHabitModal } from "@/components/habits/edit-habit-modal";
import { TIME_BLOCK_LABELS, TIME_BLOCK_ICONS, DAYS_OF_WEEK } from "@/lib/time-blocks";
import { deleteHabit } from "@/app/(app)/habits/actions";
import type { HabitWithStreak } from "@/app/(app)/habits/actions";

interface HabitCardProps {
  habit: HabitWithStreak;
}

export function HabitCard({ habit }: HabitCardProps) {
  const handleDelete = async () => {
    try {
      await deleteHabit(habit.id, habit.name);
      toast.success(`Deleted "${habit.name}"`);
    } catch (err) {
      toast.error("Failed to delete habit");
    }
  };

  const blockLabel = TIME_BLOCK_LABELS[habit.time_block];
  const blockIcon = TIME_BLOCK_ICONS[habit.time_block];
  const color = habit.color || "#888";

  return (
    <div
      className="group relative flex rounded-none border border-border/80 bg-card transition-all hover:border-border hover:shadow-md overflow-hidden"
      style={{ borderTopColor: color, borderTopWidth: "4px" }}
    >
      <div className="flex-1 flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1 min-w-0">
            <h3 className="font-semibold text-base text-foreground truncate">{habit.name}</h3>
            {habit.context && (
              <p className="text-xs text-muted-foreground line-clamp-2">{habit.context}</p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
            <EditHabitModal habit={habit} />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-none bg-secondary text-secondary-foreground font-medium">
            <span>{blockIcon}</span>
            <span>{blockLabel}</span>
          </span>

          <div className="flex items-center gap-0.5">
            {DAYS_OF_WEEK.map((d) => {
              const active = habit.days_of_week.includes(d.value);
              return (
                <span
                  key={d.value}
                  className={`size-5 rounded-none flex items-center justify-center text-[10px] font-semibold ${
                    active
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground/30"
                  }`}
                  title={d.fullLabel}
                >
                  {d.label[0]}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center border-l border-border/40 w-16 shrink-0">
        <div className="flex-1 flex items-center justify-center w-full border-b border-border/40">
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive hover:text-destructive"
            onClick={handleDelete}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
        <div className="flex-1 flex items-center justify-center w-full">
          <StreakDisplay count={habit.streak} />
        </div>
      </div>
    </div>
  );
}
