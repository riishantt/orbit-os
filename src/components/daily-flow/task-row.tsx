"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRIORITY_CONFIG } from "@/lib/time-blocks";
import { RolledOverBadge } from "@/components/daily-flow/rolled-over-badge";
import { toggleTaskOccurrenceComplete } from "@/app/(app)/daily-flow-actions";
import type { DailyFlowTaskOccurrence } from "@/app/(app)/daily-flow-actions";
import type { TimeBlockEnum } from "@/lib/supabase/types";

interface TaskRowProps {
  occurrence: DailyFlowTaskOccurrence;
  isRolledOver?: boolean;
  originalBlock?: TimeBlockEnum;
}

export function TaskRow({ occurrence, isRolledOver, originalBlock }: TaskRowProps) {
  const [loading, setLoading] = useState(false);
  const isCompleted = Boolean(occurrence.completed_at);
  const task = occurrence.task;
  const prio = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;
  const catColor = task.category?.color || "#888";

  const handleToggle = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await toggleTaskOccurrenceComplete(occurrence.id, !isCompleted);
      toast.success(isCompleted ? "Marked incomplete" : `Completed "${task.name}"`);
    } catch (err) {
      toast.error("Failed to update task");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "group flex items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-2.5 transition-all hover:border-border/80",
        isCompleted && "bg-muted/40 opacity-65 border-border/40"
      )}
      style={{ borderLeftColor: catColor, borderLeftWidth: "4px" }}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Complete button on LEFT */}
        <button
          type="button"
          onClick={handleToggle}
          disabled={loading}
          className={cn(
            "relative after:absolute after:-inset-3 size-5 rounded-md border flex items-center justify-center shrink-0 transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1",
            isCompleted
              ? "bg-primary border-primary text-primary-foreground"
              : "border-input hover:border-primary/60 bg-background"
          )}
          aria-label={isCompleted ? "Mark incomplete" : "Mark complete"}
        >
          {isCompleted && <Check className="size-3.5 stroke-[3]" />}
        </button>

        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                "font-medium text-sm text-foreground break-words line-clamp-2 sm:truncate sm:line-clamp-none",
                isCompleted && "line-through text-muted-foreground"
              )}
            >
              {task.name}
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${prio.bgClass}`}>
              {prio.label}
            </span>
            {isRolledOver && originalBlock && <RolledOverBadge originalBlock={originalBlock} />}
          </div>

          {task.context && !isCompleted && (
            <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{task.context}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground max-w-[90px] sm:max-w-none truncate">
        <span className="truncate">{task.category?.name || "Uncategorized"}</span>
      </div>
    </div>
  );
}
