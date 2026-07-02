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

  if (error || !data) {
    return [];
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

  if (error || !data) {
    return [];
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
