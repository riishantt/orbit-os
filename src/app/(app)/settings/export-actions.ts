"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateExportData() {
  const supabase = createSupabaseServerClient();
  
  const [tasksRes, catsRes, subcatsRes, subsubcatsRes, taskOccurrencesRes, memoriesRes, goalsRes] = await Promise.all([
    supabase.from("tasks").select("*"),
    supabase.from("categories").select("*"),
    supabase.from("subcategories").select("*"),
    supabase.from("sub_subcategories").select("*"),
    supabase.from("task_occurrences").select("*"),
    supabase.from("memories").select("*"),
    supabase.from("goals").select("*")
  ]);
  
  return {
    exportDate: new Date().toISOString(),
    tasks: tasksRes.data || [],
    categories: catsRes.data || [],
    subcategories: subcatsRes.data || [],
    sub_subcategories: subsubcatsRes.data || [],
    task_occurrences: taskOccurrencesRes.data || [],
    memories: memoriesRes.data || [],
    goals: goalsRes.data || [],
  };
}
