"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";

export async function getSettingsData() {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase.from("settings").select("*").maybeSingle();
  return data || {};
}

export async function updateSettings(data: Record<string, any>) {
  const supabase = createSupabaseServerClient();

  // Check if row exists
  const { data: existing } = await supabase.from("settings").select("id").maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.from("settings").update(data as any).eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("settings").insert(data as any);
    if (error) throw new Error(error.message);
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "settings.updated",
    summary: "Updated app settings",
    entityType: "settings",
  });

  revalidatePath("/settings");
  revalidatePath("/");
}

export async function createCategoryItem(level: "cat" | "sub" | "subsub", parentId: string | null, name: string, color?: string | null) {
  const supabase = createSupabaseServerClient();

  let table = "categories";
  let payload: any = { name, color: color || null };

  if (level === "sub") {
    table = "subcategories";
    payload.category_id = parentId;
  } else if (level === "subsub") {
    table = "sub_subcategories";
    payload.subcategory_id = parentId;
  }

  const { data, error } = await supabase.from(table as any).insert(payload).select().single();
  if (error || !data) throw new Error(error?.message || "Failed to create category");

  await recordEvent(supabase, {
    actor: "user",
    action: "category.created",
    summary: `Created category item "${name}"`,
    entityType: table,
    entityId: (data as any).id,
  });

  revalidatePath("/settings");
  revalidatePath("/tasks");
  return data;
}

export async function updateCategoryItem(table: "categories" | "subcategories" | "sub_subcategories", id: string, name: string, color?: string | null) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from(table as any).update({ name, color: color || null }).eq("id", id);
  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: "category.updated",
    summary: `Updated category item "${name}"`,
    entityType: table,
    entityId: id,
  });

  revalidatePath("/settings");
  revalidatePath("/tasks");
}

export async function deleteCategoryItem(table: "categories" | "subcategories" | "sub_subcategories", id: string, name: string) {
  const supabase = createSupabaseServerClient();
  await softDeleteEntity(supabase, {
    table,
    id,
    nameSnapshot: name,
    deletedBy: "user",
  });

  await recordEvent(supabase, {
    actor: "user",
    action: "category.deleted",
    summary: `Deleted category item "${name}"`,
    entityType: table,
    entityId: id,
  });

  revalidatePath("/settings");
  revalidatePath("/tasks");
}

export async function resetWholeProjectToCleanSlate() {
  const supabase = createSupabaseServerClient();

  // Wipe all user data across all tables
  await supabase.from("task_occurrences").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("tasks").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("habit_occurrences").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("habits").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("goal_links").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("goals").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("memories").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("trash_index").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("ai_execution_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await supabase.from("activity_log").delete().neq("id", "00000000-0000-0000-0000-000000000000");

  revalidatePath("/", "layout");
  return { success: true };
}
