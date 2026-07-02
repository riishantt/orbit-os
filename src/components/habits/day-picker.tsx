"use client";

import { DAYS_OF_WEEK } from "@/lib/time-blocks";
import { cn } from "@/lib/utils";

interface DayPickerProps {
  value: number[];
  onChange: (days: number[]) => void;
}

export function DayPicker({ value, onChange }: DayPickerProps) {
  const toggleDay = (dayVal: number) => {
    if (value.includes(dayVal)) {
      onChange(value.filter((d) => d !== dayVal));
    } else {
      onChange([...value, dayVal].sort());
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-start gap-1">
      {DAYS_OF_WEEK.map((day) => {
        const isSelected = value.includes(day.value);
        return (
          <button
            key={day.value}
            type="button"
            onClick={() => toggleDay(day.value)}
            aria-label={day.fullLabel}
            className={cn(
              "size-8 rounded-full text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1",
              isSelected
                ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            )}
          >
            {day.label[0]}
          </button>
        );
      })}
    </div>
  );
}
