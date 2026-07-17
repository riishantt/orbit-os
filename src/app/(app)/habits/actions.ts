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

export interface HabitCellData {
  id: string | null;
  date: string;
  completed: boolean;
  skipped: boolean;
}

export interface HabitWithTableData extends HabitWithStreak {
  cells: HabitCellData[];
}

function calculateStreak(habit: { days_of_week: number[] }, habitOccs: { date: string; completed_at: string | null; skipped_at: string | null }[]): number {
  const todayStr = toDateString();
  let streak = 0;
  const d = new Date();

  for (let i = 0; i < 365; i++) {
    const checkDateStr = toDateString(d);
    const weekday = d.getDay();

    if (habit.days_of_week.includes(weekday)) {
      const occ = habitOccs.find((o) => o.date === checkDateStr);
      if (occ && occ.completed_at) {
        streak++;
      } else if (occ && occ.skipped_at) {
      } else if (checkDateStr === todayStr) {
      } else {
        break;
      }
    }
    d.setDate(d.getDate() - 1);
  }

  return streak;
}

export async function getHabitsWithStreaks(): Promise<HabitWithStreak[]> {
  const supabase = createSupabaseServerClient();

  const [habitsRes, occsRes] = await Promise.all([
    supabase.from("habits").select("*").is("deleted_at", null).order("created_at", { ascending: true }),
    supabase.from("habit_occurrences").select("habit_id, date, completed_at, skipped_at").is("deleted_at", null),
  ]);

  const habits = habitsRes.data || [];
  const occs = occsRes.data || [];

  return habits.map((habit) => {
    const habitOccs = occs.filter((o) => o.habit_id === habit.id);
    habitOccs.sort((a, b) => b.date.localeCompare(a.date));
    const streak = calculateStreak(habit, habitOccs);
    return { ...habit, streak };
  });
}

export async function getHabitsWithTableData(): Promise<HabitWithTableData[]> {
  const supabase = createSupabaseServerClient();

  const [habitsRes, occsRes] = await Promise.all([
    supabase.from("habits").select("*").is("deleted_at", null).order("created_at", { ascending: true }),
    supabase.from("habit_occurrences").select("id, habit_id, date, completed_at, skipped_at").is("deleted_at", null),
  ]);

  const habits = habitsRes.data || [];
  const occs = occsRes.data || [];

  const today = new Date();
  const days: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(toDateString(d));
  }

  return habits.map((habit) => {
    const habitOccs = occs.filter((o) => o.habit_id === habit.id);

    const cells: HabitCellData[] = days.map((date) => {
      const occ = habitOccs.find((o) => o.date === date);
      return {
        id: occ?.id || null,
        date,
        completed: Boolean(occ?.completed_at),
        skipped: Boolean(occ?.skipped_at),
      };
    });

    const streak = calculateStreak(habit, habitOccs);

    return { ...habit, streak, cells };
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
}

export async function toggleHabitCell(habitId: string, date: string, complete: boolean) {
  const supabase = createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("habit_occurrences")
    .select("id")
    .eq("habit_id", habitId)
    .eq("date", date)
    .is("deleted_at", null)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("habit_occurrences")
      .update({
        completed_at: complete ? new Date().toISOString() : null,
        skipped_at: null,
        skip_reason: null,
      })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from("habit_occurrences")
      .insert({
        habit_id: habitId,
        date,
        completed_at: complete ? new Date().toISOString() : null,
      });
    if (error) throw new Error(error.message);
  }

  revalidatePath("/habits");
  revalidatePath("/");
  revalidatePath("/calendar");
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
