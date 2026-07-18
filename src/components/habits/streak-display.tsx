"use client";

import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

interface StreakDisplayProps {
  count: number;
}

export function StreakDisplay({ count }: StreakDisplayProps) {
  const hasStreak = count > 0;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1 rounded-none text-xs font-semibold tracking-wide transition-all",
        hasStreak
          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
          : "bg-muted text-muted-foreground"
      )}
    >
      <Flame
        className={cn("size-3.5", hasStreak && "fill-amber-500 text-amber-500 animate-pulse")}
      />
      <span>{count} {count === 1 ? "day streak" : "days streak"}</span>
    </div>
  );
}
