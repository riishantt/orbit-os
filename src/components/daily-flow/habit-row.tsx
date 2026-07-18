"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { toggleHabitOccurrenceComplete, skipHabitOccurrence, unskipHabitOccurrence } from "@/app/(app)/daily-flow-actions";
import type { DailyFlowHabitOccurrence } from "@/app/(app)/daily-flow-actions";

interface HabitRowProps {
  occurrence: DailyFlowHabitOccurrence;
}

export function HabitRow({ occurrence }: HabitRowProps) {
  const [loading, setLoading] = useState(false);
  const isCompleted = Boolean(occurrence.completed_at);
  const isSkipped = Boolean(occurrence.skipped_at);
  const habit = occurrence.habit;
  const color = habit.color || "#888";

  const handleToggleComplete = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await toggleHabitOccurrenceComplete(occurrence.id, !isCompleted);
      toast.success(isCompleted ? "Marked incomplete" : `Completed "${habit.name}"`);
    } catch (err) {
      toast.error("Failed to update habit");
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    if (loading || isSkipped) return;
    setLoading(true);
    try {
      await skipHabitOccurrence(occurrence.id, "Skipped from Daily Flow");
      toast.info(`Skipped "${habit.name}" for today`);
    } catch (err) {
      toast.error("Failed to skip habit");
    } finally {
      setLoading(false);
    }
  };

  const handleUnskip = async () => {
    if (loading || !isSkipped) return;
    setLoading(true);
    try {
      await unskipHabitOccurrence(occurrence.id);
      toast.success(`Unskipped "${habit.name}"`);
    } catch (err) {
      toast.error("Failed to unskip habit");
    } finally {
      setLoading(false);
    }
  };

  if (isSkipped) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-none border border-dashed bg-muted/20 px-3.5 py-2 opacity-60 hover:opacity-100 transition-opacity">
        <span className="text-sm line-through text-muted-foreground">{habit.name}</span>
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase font-mono text-muted-foreground">Skipped</span>
          <button
            type="button"
            onClick={handleUnskip}
            disabled={loading}
            className="text-xs font-medium text-primary hover:underline focus:outline-none"
          >
            Unskip
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group flex items-center justify-between gap-3 rounded-none border bg-card px-3.5 py-2.5 transition-all hover:border-border/80",
        isCompleted && "bg-muted/40 opacity-65 border-border/40"
      )}
      style={{ borderLeftColor: color, borderLeftWidth: "4px" }}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Complete button on LEFT */}
        <button
          type="button"
          onClick={handleToggleComplete}
          disabled={loading}
          className={cn(
            "relative after:absolute after:-inset-3 size-5 rounded-none border flex items-center justify-center shrink-0 transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1",
            isCompleted
              ? "bg-primary border-primary text-primary-foreground"
              : "border-input hover:border-primary/60 bg-background"
          )}
          aria-label={isCompleted ? "Mark incomplete" : "Mark complete"}
        >
          {isCompleted && <Check className="size-3.5 stroke-[3]" />}
        </button>

        <div className="flex flex-col min-w-0 flex-1">
          <span
            className={cn(
              "font-medium text-sm text-foreground break-words line-clamp-2 sm:truncate sm:line-clamp-none",
              isCompleted && "line-through text-muted-foreground"
            )}
          >
            {habit.name}
          </span>
          {habit.context && !isCompleted && (
            <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{habit.context}</p>
          )}
        </div>
      </div>

      {/* Skip button on RIGHT (only for habits!) */}
      {!isCompleted && (
        <button
          type="button"
          onClick={handleSkip}
          disabled={loading}
          title="Skip habit for today"
          className="relative after:absolute after:-inset-3 size-6 rounded-none hover:bg-destructive/10 text-muted-foreground hover:text-destructive flex items-center justify-center transition-colors opacity-70 group-hover:opacity-100"
          aria-label="Skip habit"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
