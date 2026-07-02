"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getEvents(limit: number = 50, actorFilter?: string) {
  const supabase = createSupabaseServerClient();
  let query = supabase.from("events").select("*").order("created_at", { ascending: false }).limit(limit);

  if (actorFilter && actorFilter !== "all") {
    query = query.eq("actor", actorFilter as any);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return data;
}

export async function getDashboardOverviewData() {
  const supabase = createSupabaseServerClient();
  const [tasksRes, habitsRes, taskOccRes, habitOccRes, eventsRes] = await Promise.all([
    supabase.from("tasks").select("id, name, priority, course_target_date").is("deleted_at", null).limit(5),
    supabase.from("habits").select("id, name").is("deleted_at", null).limit(5),
    supabase.from("task_occurrences").select("id, completed_at").is("deleted_at", null),
    supabase.from("habit_occurrences").select("id, completed_at").is("deleted_at", null),
    getEvents(8),
  ]);

  const taskOccurrences = taskOccRes.data || [];
  const habitOccurrences = habitOccRes.data || [];
  const totalOccurrences = taskOccurrences.length + habitOccurrences.length;
  const completedOccurrences =
    taskOccurrences.filter((item) => Boolean(item.completed_at)).length +
    habitOccurrences.filter((item) => Boolean(item.completed_at)).length;
  const completionPercentage = totalOccurrences > 0
    ? Math.round((completedOccurrences / totalOccurrences) * 100)
    : 0;
  const highPriorityTask = (tasksRes.data || []).find((task) => task.priority === "high");
  const firstHabit = habitsRes.data?.[0];
  const upcomingDeadlines = (tasksRes.data || [])
    .filter((task) => task.course_target_date)
    .map((task) => ({
      id: task.id,
      title: task.name,
      date: task.course_target_date,
      priority: task.priority,
    }));

  return {
    completionPercentage,
    weeklyProgressPercentage: completionPercentage,
    currentFocus: highPriorityTask?.name || firstHabit?.name || "No active focus yet",
    currentGoal: "No active goal yet",
    aiConfidence: eventsRes.length > 0 ? 80 : 0,
    currentStreak: completedOccurrences > 0 ? 1 : 0,
    recentActivity: eventsRes,
    upcomingDeadlines,
  };
}
