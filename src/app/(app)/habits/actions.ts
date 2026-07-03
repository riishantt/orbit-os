"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";
import { toDateString } from "@/lib/time-blocks";
import type { TimeBlockEnum } from "@/lib/supabase/types";

export interface HabitWithStreak {
  id: string;
  name: string;
  time_block: TimeBlockEnum;
  days_of_week: number[];
  color: string | null;
  context: string | null;
  created_at: string;
  streak: number;
}

export async function getHabitsWithStreaks(): Promise<HabitWithStreak[]> {
  const supabase = createSupabaseServerClient();

  const [habitsRes, occsRes] = await Promise.all([
    supabase.from("habits").select("*").is("deleted_at", null).order("created_at", { ascending: true }),
    supabase.from("habit_occurrences").select("habit_id, date, completed_at, skipped_at").is("deleted_at", null),
  ]);

  const habits = habitsRes.data || [];
  const occs = occsRes.data || [];

  const todayStr = toDateString();

  return habits.map((habit) => {
    const habitOccs = occs.filter((o) => o.habit_id === habit.id);
    // Sort by date descending
    habitOccs.sort((a, b) => b.date.localeCompare(a.date));

    let streak = 0;
    const d = new Date();

    // Check backwards day by day for up to 365 days
    for (let i = 0; i < 365; i++) {
      const checkDateStr = toDateString(d);
      const weekday = d.getDay();

      // Is habit scheduled for this weekday?
      if (habit.days_of_week.includes(weekday)) {
        const occ = habitOccs.find((o) => o.date === checkDateStr);
        if (occ && occ.completed_at) {
          streak++;
        } else if (occ && occ.skipped_at) {
          // Skipped doesn't break streak, continue backwards
        } else if (checkDateStr === todayStr) {
          // Today not completed yet doesn't break streak if today is still in progress
        } else {
          // Missed! Break streak.
          break;
        }
      }
      d.setDate(d.getDate() - 1);
    }

    return {
      ...habit,
      streak,
    };
  });
}

export async function createHabit(input: {
  name: string;
  timeBlock: TimeBlockEnum;
  daysOfWeek: number[];
  color?: string | null;
  context?: string | null;
}) {
  const supabase = createSupabaseServerClient();
  const { data: habit, error } = await supabase
    .from("habits")
    .insert({
      name: input.name,
      time_block: input.timeBlock,
      days_of_week: input.daysOfWeek.length > 0 ? input.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
      color: input.color || null,
      context: input.context || null,
    })
    .select()
    .single();

  if (error || !habit) throw new Error(error?.message || "Failed to create habit");

  await recordEvent(supabase, {
    actor: "user",
    action: "habit.created",
    summary: `Created habit "${habit.name}"`,
    entityType: "habit",
    entityId: habit.id,
  });

  // Ensure occurrence created if scheduled for today
  const today = new Date();
  if (habit.days_of_week.includes(today.getDay())) {
    await supabase.from("habit_occurrences").insert({
      habit_id: habit.id,
      date: toDateString(today),
    });
  }

  revalidatePath("/habits");
  revalidatePath("/");
  revalidatePath("/calendar");
  return habit;
}

export async function updateHabit(
  id: string,
  input: {
    name: string;
    timeBlock: TimeBlockEnum;
    daysOfWeek: number[];
    color?: string | null;
    context?: string | null;
  }
) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase
    .from("habits")
    .update({
      name: input.name,
      time_block: input.timeBlock,
      days_of_week: input.daysOfWeek,
      color: input.color || null,
      context: input.context || null,
    })
    .eq("id", id);

  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: "habit.updated",
    summary: `Updated habit "${input.name}"`,
    entityType: "habit",
    entityId: id,
  });

  revalidatePath("/habits");
  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function deleteHabit(id: string, name: string) {
  const supabase = createSupabaseServerClient();
  await softDeleteEntity(supabase, {
    table: "habits",
    id,
    nameSnapshot: name,
    deletedBy: "user",
  });

  await recordEvent(supabase, {
    actor: "user",
    action: "habit.deleted",
    summary: `Deleted habit "${name}"`,
    entityType: "habit",
    entityId: id,
  });

  revalidatePath("/habits");
  revalidatePath("/");
  revalidatePath("/calendar");
}
