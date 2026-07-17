"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { toDateString } from "@/lib/time-blocks";

export interface DailyFlowTaskOccurrence {
  id: string;
  task_id: string;
  date: string;
  time_block: "morning" | "afternoon" | "evening" | "night";
  completed_at: string | null;
  task: {
    id: string;
    name: string;
    priority: "low" | "medium" | "high";
    category_id: string;
    context: string | null;
    category?: { id: string; name: string; color: string | null } | null;
  };
}

export interface DailyFlowHabitOccurrence {
  id: string;
  habit_id: string;
  date: string;
  completed_at: string | null;
  skipped_at: string | null;
  skip_reason: string | null;
  habit: {
    id: string;
    name: string;
    time_block: "morning" | "afternoon" | "evening" | "night";
    color: string | null;
    context: string | null;
  };
}

export async function ensureTodayOccurrences(dateStr: string = toDateString()) {
  const supabase = createSupabaseServerClient();
  const d = new Date(dateStr);
  const weekday = d.getUTCDay();

  const { data: activeHabits } = await supabase
    .from("habits")
    .select("id, days_of_week")
    .is("deleted_at", null);

  const habitsForToday = (activeHabits || []).filter((h) => h.days_of_week.includes(weekday));

  if (habitsForToday.length > 0) {
    const { error } = await supabase.rpc("ensure_habit_occurrences", {
      p_habit_ids: habitsForToday.map((h) => h.id),
      p_date: dateStr,
    });

    // Fallback if the DB function doesn't exist yet (migration not applied)
    if (error?.message?.includes("function") || error?.message?.includes("not found")) {
      const { data: existingHabitOccs } = await supabase
        .from("habit_occurrences")
        .select("habit_id")
        .eq("date", dateStr)
        .is("deleted_at", null);

      const existingHabitIds = new Set((existingHabitOccs || []).map((o) => o.habit_id));
      const missingHabits = habitsForToday.filter((h) => !existingHabitIds.has(h.id));

      if (missingHabits.length > 0) {
        await supabase.from("habit_occurrences").insert(
          missingHabits.map((h) => ({ habit_id: h.id, date: dateStr }))
        );
      }
    } else if (error) {
      console.error("ensure_habit_occurrences error", error);
    }
  }

  // Automated feature: archive past incomplete tasks
  const { data: pastUncompletedOccurrences } = await supabase
    .from("task_occurrences")
    .select("task_id")
    .lt("date", dateStr)
    .is("completed_at", null)
    .is("deleted_at", null);

  if (pastUncompletedOccurrences && pastUncompletedOccurrences.length > 0) {
    const taskIds = [...new Set(pastUncompletedOccurrences.map((o) => o.task_id))];
    await supabase
      .from("tasks")
      .update({ archived: true, archived_at: new Date().toISOString() })
      .in("id", taskIds)
      .eq("archived", false);
  }
}

export async function getDailyFlowData(dateStr: string = toDateString()) {
  await ensureTodayOccurrences(dateStr);

  const supabase = createSupabaseServerClient();

  const [settingsRes, taskOccsRes, habitOccsRes, catsRes] = await Promise.all([
    supabase.from("settings").select("time_block_hours").maybeSingle(),
    supabase
      .from("task_occurrences")
      .select(`
        *,
        task:tasks(
          id, name, priority, category_id, context, deleted_at,
          category:categories(id, name, color)
        )
      `)
      .eq("date", dateStr)
      .is("deleted_at", null),
    supabase
      .from("habit_occurrences")
      .select(`
        *,
        habit:habits(id, name, time_block, color, context, deleted_at)
      `)
      .eq("date", dateStr)
      .is("deleted_at", null),
    supabase
      .from("categories")
      .select("*")
      .is("deleted_at", null)
      .order("sort_order", { ascending: true }),
  ]);

  const rawHabitOccs = habitOccsRes.data || [];

  // Filter out null/deleted habits, then deduplicate by habit_id
  const seenHabitIds = new Set<string>();
  const validHabitOccs = rawHabitOccs.filter((occ) => {
    if (!occ.habit || occ.habit.deleted_at) return false;
    if (seenHabitIds.has(occ.habit_id)) return false;
    seenHabitIds.add(occ.habit_id);
    return true;
  }) as unknown as DailyFlowHabitOccurrence[];

  const rawTaskOccs = taskOccsRes.data || [];
  const validTaskOccs = rawTaskOccs.filter((occ) => occ.task && !occ.task.deleted_at);

  return {
    settings: settingsRes.data || { time_block_hours: null },
    taskOccurrences: validTaskOccs as unknown as DailyFlowTaskOccurrence[],
    habitOccurrences: validHabitOccs,
    categories: catsRes.data || [],
  };
}

export async function toggleTaskOccurrenceComplete(occurrenceId: string, complete: boolean) {
  const supabase = createSupabaseServerClient();
  const completedAt = complete ? new Date().toISOString() : null;

  const { error } = await supabase
    .from("task_occurrences")
    .update({ completed_at: completedAt })
    .eq("id", occurrenceId);

  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: complete ? "task.completed" : "task.uncompleted",
    summary: `${complete ? "Completed" : "Uncompleted"} task occurrence`,
    entityType: "task_occurrence",
    entityId: occurrenceId,
  });

  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function toggleHabitOccurrenceComplete(occurrenceId: string, complete: boolean) {
  const supabase = createSupabaseServerClient();
  const completedAt = complete ? new Date().toISOString() : null;

  const { error } = await supabase
    .from("habit_occurrences")
    .update({
      completed_at: completedAt,
      skipped_at: null,
      skip_reason: null,
    })
    .eq("id", occurrenceId);

  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: complete ? "habit.completed" : "habit.uncompleted",
    summary: `${complete ? "Completed" : "Uncompleted"} habit occurrence`,
    entityType: "habit_occurrence",
    entityId: occurrenceId,
  });

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/habits");
}

export async function skipHabitOccurrence(occurrenceId: string, reason?: string) {
  const supabase = createSupabaseServerClient();
  const skippedAt = new Date().toISOString();

  const { error } = await supabase
    .from("habit_occurrences")
    .update({
      skipped_at: skippedAt,
      skip_reason: reason || "Skipped",
      completed_at: null,
    })
    .eq("id", occurrenceId);

  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: "habit.skipped",
    summary: `Skipped habit occurrence`,
    entityType: "habit_occurrence",
    entityId: occurrenceId,
  });

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/habits");
}

export async function unskipHabitOccurrence(occurrenceId: string) {
  const supabase = createSupabaseServerClient();

  const { error } = await supabase
    .from("habit_occurrences")
    .update({
      skipped_at: null,
      skip_reason: null,
    })
    .eq("id", occurrenceId);

  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: "habit.unskipped",
    summary: `Unskipped habit occurrence`,
    entityType: "habit_occurrence",
    entityId: occurrenceId,
  });

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/habits");
}
