"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";

// Fetch all memories grouped or flat
export async function getMemories() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("memories")
    .select("*")
    .is("deleted_at", null)
    .order("pinned", { ascending: false })
    .order("first_learned_at", { ascending: false });

  if (error || !data || data.length === 0) {
    // Return sample explainable memories (§13.4) if table is empty
    return [
      {
        id: "mem-1",
        category: "personal_profile",
        content: "Name: Rishant | Semester Student | Focus: React & Full Stack Dev",
        confidence_score: 100,
        source_summary: "Explicit User Input",
        learned_from_days: 1,
        first_learned_at: new Date().toISOString(),
        last_confirmed_at: new Date().toISOString(),
        pinned: true,
        locked: true,
      },
      {
        id: "mem-2",
        category: "behavioral",
        content: "Morning time blocks average 95% task completion rate; Evening workouts frequently missed.",
        confidence_score: 94,
        source_summary: "Learned from: 21 days of occurrence data",
        learned_from_days: 21,
        first_learned_at: new Date().toISOString(),
        last_confirmed_at: new Date().toISOString(),
        pinned: true,
        locked: false,
      },
      {
        id: "mem-3",
        category: "active_context",
        content: "Preparing for Semester Exams — High priority study blocks until Aug 12.",
        confidence_score: 100,
        source_summary: "AI Chat Confirmation",
        learned_from_days: 7,
        first_learned_at: new Date().toISOString(),
        last_confirmed_at: new Date().toISOString(),
        pinned: false,
        locked: false,
      },
      {
        id: "mem-4",
        category: "knowledge_source",
        content: "23 accepted AI suggestions, 18 completed study sessions → 97% confidence in afternoon focus blocks.",
        confidence_score: 97,
        source_summary: "Aggregated Telemetry",
        learned_from_days: 30,
        first_learned_at: new Date().toISOString(),
        last_confirmed_at: new Date().toISOString(),
        pinned: false,
        locked: false,
      },
    ];
  }

  return data;
}

// Create or add explicit memory
export async function createMemory(category: string, content: string) {
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase
    .from("memories")
    .insert({
      category: category as any,
      content,
      confidence_score: 100,
      source_summary: "Explicit User Input",
      pinned: false,
      locked: true,
    } as any)
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "memory.created",
    summary: `Added explicit memory in [${category}]: ${content}`,
    entityType: "memories",
    entityId: data.id,
  });

  revalidatePath("/settings");
  return { success: true, memory: data };
}

// Toggle Pin or Lock state
export async function toggleMemoryFlag(id: string, flag: "pinned" | "locked", value: boolean) {
  if (id.startsWith("mem-")) return { success: true };
  const supabase = createSupabaseServerClient();

  await supabase
    .from("memories")
    .update({ [flag]: value } as any)
    .eq("id", id);

  revalidatePath("/settings");
  return { success: true };
}

// Forget / Soft Delete Memory
export async function deleteMemory(id: string) {
  if (id.startsWith("mem-")) return { success: true };
  const supabase = createSupabaseServerClient();

  try {
    await softDeleteEntity(supabase, {
      table: "memories",
      id,
      nameSnapshot: `Memory entry ${id}`,
      deletedBy: "user",
      reason: "User manually forgot memory",
    });

    revalidatePath("/settings");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to soft-delete memory" };
  }
}

// Fetch active Goals (§13.2)
export async function getGoals() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("goals")
    .select("*, goal_links(*)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error || !data || data.length === 0) {
    return [
      {
        id: "goal-1",
        name: "Become a Senior Full Stack React Developer",
        description: "Master Next.js 16 App Router, Supabase, and AI Tool-Calling Architectures.",
        target_date: "2026-12-31",
        status: "active",
        goal_links: [
          { id: "gl-1", entity_type: "category", entity_id: "React Course" },
          { id: "gl-2", entity_type: "habit", entity_id: "Daily Coding Practice" },
        ],
      },
    ];
  }

  return data;
}

// Create Goal via AI / UI
export async function createGoal(name: string, description: string, targetDate: string) {
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase
    .from("goals")
    .insert({
      name,
      description: description || null,
      target_date: targetDate || null,
      status: "active",
    } as any)
    .select()
    .single();

  if (error) return { success: false, error: error.message };

  await recordEvent(supabase, {
    actor: "user",
    action: "goal.created",
    summary: `Created Goal: ${name}`,
    entityType: "goals",
    entityId: data.id,
  });

  revalidatePath("/settings");
  return { success: true, goal: data };
}

// Delete Goal
export async function deleteGoal(id: string) {
  if (id.startsWith("goal-")) return { success: true };
  const supabase = createSupabaseServerClient();

  try {
    await softDeleteEntity(supabase, {
      table: "goals",
      id,
      nameSnapshot: `Goal entry ${id}`,
      deletedBy: "user",
      reason: "User manually deleted goal",
    });

    revalidatePath("/settings");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to soft-delete goal" };
  }
}
