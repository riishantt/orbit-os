/**
 * Time-block utilities used across Daily Flow, Tasks, Habits, and Settings.
 * The user can override default hours in settings.time_block_hours.
 */

import type { TimeBlockEnum, Json } from "@/lib/supabase/types";

export const TIME_BLOCK_ORDER: TimeBlockEnum[] = [
  "morning",
  "afternoon",
  "evening",
  "night",
];

export const TIME_BLOCK_LABELS: Record<TimeBlockEnum, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};

export const TIME_BLOCK_ICONS: Record<TimeBlockEnum, string> = {
  morning: "☀️",
  afternoon: "🌤️",
  evening: "🌅",
  night: "🌙",
};

/** Default ranges in [startHour, endHour) 24h clock. */
export const DEFAULT_TIME_BLOCK_HOURS: Record<TimeBlockEnum, [number, number]> = {
  morning: [5, 12],
  afternoon: [12, 17],
  evening: [17, 21],
  night: [21, 5], // wraps past midnight
};

export type TimeBlockHours = Record<TimeBlockEnum, [number, number]>;

/** Parse the JSON stored in settings.time_block_hours into typed ranges. */
export function parseTimeBlockHours(json: Json | undefined | null): TimeBlockHours {
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    return DEFAULT_TIME_BLOCK_HOURS;
  }
  const obj = json as Record<string, unknown>;
  const result = { ...DEFAULT_TIME_BLOCK_HOURS };
  for (const block of TIME_BLOCK_ORDER) {
    const val = obj[block];
    if (Array.isArray(val) && val.length === 2 && typeof val[0] === "number" && typeof val[1] === "number") {
      result[block] = [val[0], val[1]];
    }
  }
  return result;
}

/**
 * Given the current hour (0–23), determine which time block it falls into.
 * Handles the night block wrapping past midnight (e.g. 21–5 means 21,22,23,0,1,2,3,4).
 */
export function getCurrentTimeBlock(
  hours: TimeBlockHours = DEFAULT_TIME_BLOCK_HOURS,
  now: Date = new Date()
): TimeBlockEnum {
  const h = now.getHours();
  for (const block of TIME_BLOCK_ORDER) {
    const [start, end] = hours[block];
    if (start < end) {
      // Normal range (e.g. morning 5-12)
      if (h >= start && h < end) return block;
    } else {
      // Wrapping range (e.g. night 21-5)
      if (h >= start || h < end) return block;
    }
  }
  // Fallback — should never reach here with valid config
  return "morning";
}

/**
 * Check whether a given time block has elapsed for the day.
 * Used for rollover computation: occurrences whose block has fully
 * elapsed and completed_at IS NULL are displayed in the current block.
 */
export function isBlockElapsed(
  block: TimeBlockEnum,
  hours: TimeBlockHours = DEFAULT_TIME_BLOCK_HOURS,
  now: Date = new Date()
): boolean {
  const currentBlock = getCurrentTimeBlock(hours, now);
  const currentIdx = TIME_BLOCK_ORDER.indexOf(currentBlock);
  const blockIdx = TIME_BLOCK_ORDER.indexOf(block);
  // A block is elapsed if it comes before the current block in the day order.
  // Night is a special case — it's the last block of the day, so it
  // never rolls into tomorrow ("Night occurrences that finish incomplete
  // do not roll into tomorrow; they're simply missed for stats purposes").
  return blockIdx < currentIdx;
}

/**
 * Get the label for how a task rolled over, e.g. "rolled over from Morning".
 */
export function rolloverLabel(originalBlock: TimeBlockEnum): string {
  return `rolled over from ${TIME_BLOCK_LABELS[originalBlock]}`;
}

/** Days of week constants matching the days_of_week int[] on habits. */
export const DAYS_OF_WEEK = [
  { value: 0, label: "Sun", fullLabel: "Sunday" },
  { value: 1, label: "Mon", fullLabel: "Monday" },
  { value: 2, label: "Tue", fullLabel: "Tuesday" },
  { value: 3, label: "Wed", fullLabel: "Wednesday" },
  { value: 4, label: "Thu", fullLabel: "Thursday" },
  { value: 5, label: "Fri", fullLabel: "Friday" },
  { value: 6, label: "Sat", fullLabel: "Saturday" },
];

/** Priority colors for badges and UI indicators. */
export const PRIORITY_CONFIG = {
  low: { label: "Low", color: "hsl(142, 71%, 45%)", bgClass: "bg-green-500/15 text-green-700 dark:text-green-400" },
  medium: { label: "Medium", color: "hsl(38, 92%, 50%)", bgClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  high: { label: "High", color: "hsl(0, 84%, 60%)", bgClass: "bg-red-500/15 text-red-700 dark:text-red-400" },
} as const;

/** Format a date as YYYY-MM-DD for Postgres date columns. */
export function toDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
