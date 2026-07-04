"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";

export interface SystemStep {
  id: string;
  system_id: string;
  text: string;
  is_completed: boolean;
  sort_order: number;
  created_at: string;
}

export interface System {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  steps?: SystemStep[];
}

/**
 * Fetch all systems and their steps, ordered by creation date descending,
 * with steps sorted by their sort_order ascending.
 */
export async function getSystems(): Promise<System[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await (supabase as any)
    .from("systems")
    .select("*, system_steps(*)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error || !data) {
    console.error("Error fetching systems:", error);
    return [];
  }

  return (data as any[]).map((system) => ({
    ...system,
    steps: system.system_steps
      ? [...system.system_steps].sort((a, b) => a.sort_order - b.sort_order)
      : [],
  }));
}

/**
 * Create a new system and its associated checklist steps.
 */
export async function createSystem(
  name: string,
  description: string | null,
  stepTexts: string[]
): Promise<{ success: boolean; system?: System; error?: string }> {
  if (!name.trim()) {
    return { success: false, error: "System name cannot be empty" };
  }

  const supabase = createSupabaseServerClient();
  
  const { data: system, error: systemError } = await (supabase as any)
    .from("systems")
    .insert({
      name: name.trim(),
      description: description?.trim() || null,
    })
    .select()
    .single();

  if (systemError || !system) {
    return { success: false, error: systemError?.message || "Failed to create system" };
  }

  if (stepTexts && stepTexts.length > 0) {
    const stepsToInsert = stepTexts
      .map((text, index) => ({
        system_id: system.id,
        text: text.trim(),
        is_completed: false,
        sort_order: index,
      }))
      .filter((step) => step.text.length > 0);

    if (stepsToInsert.length > 0) {
      const { error: stepsError } = await (supabase as any)
        .from("system_steps")
        .insert(stepsToInsert);

      if (stepsError) {
        console.error("Error creating system steps:", stepsError);
      }
    }
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "system.created",
    summary: `Created system: "${system.name}" with ${stepTexts.filter(t => t.trim().length > 0).length} steps`,
    entityType: "systems",
    entityId: system.id,
  });

  revalidatePath("/systems");
  return { success: true, system };
}

/**
 * Update a system's name, description, and sync its steps list.
 */
export async function updateSystem(
  id: string,
  name: string,
  description: string | null,
  steps: { id?: string; text: string; is_completed?: boolean }[]
): Promise<{ success: boolean; error?: string }> {
  if (!name.trim()) {
    return { success: false, error: "System name cannot be empty" };
  }

  const supabase = createSupabaseServerClient();

  const { error: systemError } = await (supabase as any)
    .from("systems")
    .update({
      name: name.trim(),
      description: description?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (systemError) {
    return { success: false, error: systemError.message };
  }

  const { data: existingSteps, error: fetchError } = await (supabase as any)
    .from("system_steps")
    .select("id")
    .eq("system_id", id);

  if (fetchError) {
    return { success: false, error: fetchError.message };
  }

  const existingIds: string[] = existingSteps?.map((s: any) => s.id) || [];
  const keepIds = steps.map((s) => s.id).filter(Boolean) as string[];

  // Delete steps that were removed
  const idsToDelete = existingIds.filter((eid) => !keepIds.includes(eid));
  if (idsToDelete.length > 0) {
    await (supabase as any)
      .from("system_steps")
      .delete()
      .in("id", idsToDelete);
  }

  // Update or insert steps
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.id) {
      await (supabase as any)
        .from("system_steps")
        .update({
          text: step.text.trim(),
          is_completed: step.is_completed ?? false,
          sort_order: i,
        })
        .eq("id", step.id);
    } else if (step.text.trim()) {
      await (supabase as any)
        .from("system_steps")
        .insert({
          system_id: id,
          text: step.text.trim(),
          is_completed: step.is_completed ?? false,
          sort_order: i,
        });
    }
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "system.updated",
    summary: `Updated system: "${name}"`,
    entityType: "systems",
    entityId: id,
  });

  revalidatePath("/systems");
  return { success: true };
}

/**
 * Soft-delete a system.
 */
export async function deleteSystem(
  id: string,
  name: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseServerClient();
  try {
    await softDeleteEntity(supabase, {
      table: "systems" as any,
      id,
      nameSnapshot: name,
      deletedBy: "user",
      reason: "User deleted system checklist",
    });

    await recordEvent(supabase, {
      actor: "user",
      action: "system.deleted",
      summary: `Deleted system: "${name}"`,
      entityType: "systems",
      entityId: id,
    });

    revalidatePath("/systems");
    revalidatePath("/trash");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to delete system" };
  }
}

/**
 * Toggle a step's completed state.
 */
export async function toggleStep(
  stepId: string,
  isCompleted: boolean
): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseServerClient();
  const { error } = await (supabase as any)
    .from("system_steps")
    .update({ is_completed: isCompleted })
    .eq("id", stepId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/systems");
  return { success: true };
}

/**
 * Reset all items in a system checklist (set is_completed = false).
 */
export async function resetSystem(
  systemId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseServerClient();
  const { error } = await (supabase as any)
    .from("system_steps")
    .update({ is_completed: false })
    .eq("system_id", systemId);

  if (error) {
    return { success: false, error: error.message };
  }

  const { data: system } = await (supabase as any)
    .from("systems")
    .select("name")
    .eq("id", systemId)
    .single();

  await recordEvent(supabase, {
    actor: "user",
    action: "system.reset",
    summary: `Reset checklist for system: "${system?.name || 'unknown'}"`,
    entityType: "systems",
    entityId: systemId,
  });

  revalidatePath("/systems");
  return { success: true };
}
