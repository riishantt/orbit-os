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

// Generate or fetch today's Daily Briefing (§14.1)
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

  // Generate deterministic rich briefing content adhering to §14.1 9 sections
  const briefingContent = {
    header: "Yesterday you completed 18/20 scheduled items (90% rate). Your morning focus continues to be your strongest performance block.",
    priorities: [
      { id: 1, text: "Finish Next.js 16 Server Actions module", estimatedMinutes: 60 },
      { id: 2, text: "Review Physics Lab Assignment draft", estimatedMinutes: 45 },
      { id: 3, text: "Upper body strength workout", estimatedMinutes: 40 },
    ],
    totalFocusMinutes: 145,
    reminders: [
      "Physics Lab Assignment is due this Friday at 5:00 PM.",
      "Check in on open pull request for client landing page.",
    ],
    suggestions: [
      {
        id: "sug-b1",
        title: "Move Chemistry study session to Afternoon",
        reasoning: "Yesterday I suggested moving React to afternoon. You did, and finished 32 mins faster than average — I'll keep recommending afternoon sessions.",
      },
    ],
    learning: [
      {
        courseName: "Full Stack Next.js 16 Architecture",
        unitsDone: 14,
        totalUnits: 24,
        hoursDone: 18.5,
        totalHours: 32,
        status: "ahead",
        recommendation: "On track to complete 5 days ahead of December target.",
      },
    ],
    weeklyStats: { completionRate: 88, tasksCompleted: 42, habitsCompleted: 28, learningHours: 12.5 },
    observations: [
      "Workouts scheduled after 8 PM have a 40% completion rate vs 95% in morning blocks.",
      "Deep focus learning blocks are most consistent on Tuesdays and Thursdays.",
    ],
    forecast: [
      { project: "Canva Redesign", status: "at_risk", note: "No activity in 32 days" },
      { project: "React Course", status: "on_track", note: "Target completion Dec 15" },
    ],
    closingRecommendation: "Protect your 9:00 AM block exclusively for high-priority learning today.",
  };

  const { data: inserted } = await supabase
    .from("reports")
    .insert({
      type: "daily_briefing" as any,
      period_date: today,
      content: briefingContent as any,
    } as any)
    .select()
    .single();

  await recordEvent(supabase, {
    actor: "ai",
    action: "briefing.generated",
    summary: `Generated Daily Briefing for ${today}`,
    entityType: "reports",
  });

  return inserted || { id: "mock-briefing", type: "daily_briefing", period_date: today, content: briefingContent };
}

// Submit End-of-Day Review (§14.2)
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

// Generate or fetch Sunday Weekly Review (§14.3)
export async function getOrGenerateWeeklyReview() {
  const today = new Date().toISOString().split("T")[0];
  const supabase = createSupabaseServerClient();

  const weeklyContent = {
    summary: "Strong execution week with an overall completion rate of 88% across 70 scheduled occurrences.",
    stats: { tasksCompleted: 42, habitsCompleted: 28, learningHours: 12.5 },
    biggestWin: "Completed 4 complex modules of Full Stack Next.js Architecture.",
    biggestBottleneck: "Evening fatigue causing missed habits after 8:00 PM.",
    aiLearned: [
      { pattern: "Morning coding sessions average 35 minutes longer focus time.", confidence: 96 },
    ],
    nextWeekFocus: [
      "Shift remaining evening workouts to morning blocks.",
      "Complete Milestone 2 of Orbit Web Application.",
    ],
    reflection: "Your consistent daily routines are building high leverage. Maintaining morning study hours will guarantee early course completion.",
  };

  return {
    id: "mock-weekly",
    type: "weekly_review",
    period_date: today,
    content: weeklyContent,
  };
}
