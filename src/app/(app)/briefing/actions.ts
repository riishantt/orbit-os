"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";

// Fetch reports of specific type
export async function getReports(type?: "daily_briefing" | "eod_review" | "weekly_review") {
  const supabase = createSupabaseServerClient();
  let query = supabase.from("reports").select("*").order("period_date", { ascending: false });
  if (type) query = query.eq("type", type as any);

  const { data, error } = await query;
  if (error || !data || data.length === 0) {
    return [];
  }
  return data;
}

// Generate or fetch today's Daily Briefing
export async function getOrGenerateDailyBriefing() {
  const today = new Date().toISOString().split("T")[0];
  const supabase = createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("reports")
    .select("*")
    .eq("type", "daily_briefing" as any)
    .eq("period_date", today)
    .maybeSingle();

  if (existing) return existing;
  return null;
}

// Submit End-of-Day Review
export async function submitEodReview(responses: {
  rating: number;
  slowedDownFactors: string[];
  biggestAchievement: string;
  memoryNote?: string;
  scheduleRealism: string;
  courseUnitReached?: number;
}) {
  const today = new Date().toISOString().split("T")[0];
  const supabase = createSupabaseServerClient();

  // If user provided a memory note, insert into AI memories
  if (responses.memoryNote?.trim()) {
    await supabase.from("memories").insert({
      category: "active_context" as any,
      content: responses.memoryNote.trim(),
      confidence_score: 100,
      source_summary: `End-of-Day Review (${today})`,
      pinned: false,
      locked: true,
    } as any);
  }

  const { data: inserted, error } = await supabase
    .from("reports")
    .insert({
      type: "eod_review" as any,
      period_date: today,
      content: responses as any,
      eod_responses: responses as any,
    } as any)
    .select()
    .single();

  if (error) return { success: false, error: error.message };

  await recordEvent(supabase, {
    actor: "user",
    action: "review.eod_submitted",
    summary: `Submitted End-of-Day Review (${responses.rating}/5 stars)`,
    entityType: "reports",
    entityId: inserted.id,
  });

  revalidatePath("/briefing");
  revalidatePath("/settings");
  return { success: true, report: inserted };
}

// Generate or fetch Sunday Weekly Review
export async function getOrGenerateWeeklyReview() {
  const today = new Date().toISOString().split("T")[0];
  const supabase = createSupabaseServerClient();

  const { data } = await supabase
    .from("reports")
    .select("*")
    .eq("type", "weekly_review" as any)
    .eq("period_date", today)
    .maybeSingle();

  return data;
}

// Fetch real stats for today for the EOD Review Modal
export async function getTodayStats() {
  const today = new Date().toISOString().split("T")[0];
  const supabase = createSupabaseServerClient();

  const [tasksRes, habitsRes] = await Promise.all([
    supabase.from("task_occurrences").select("completed_at").eq("date", today).is("deleted_at", null),
    supabase.from("habit_occurrences").select("completed_at").eq("date", today).is("deleted_at", null),
  ]);

  const tasks = tasksRes.data || [];
  const habits = habitsRes.data || [];

  return {
    tasksCompleted: tasks.filter(t => t.completed_at).length,
    tasksTotal: tasks.length,
    habitsCompleted: habits.filter(h => h.completed_at).length,
    habitsTotal: habits.length,
    focusTime: tasks.filter(t => t.completed_at).length * 25, // estimate 25m per task
  };
}
