"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { restoreEntity } from "@/lib/db/trash";
import { recordEvent } from "@/lib/db/events";

export async function getTrashItems() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("trash_index")
    .select("*")
    .order("deleted_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data;
}

export async function restoreTrashItem(trashId: string, nameSnapshot: string) {
  const supabase = createSupabaseServerClient();
  try {
    await restoreEntity(supabase, trashId);
    await recordEvent(supabase, {
      actor: "user",
      action: "trash.restored",
      summary: `Restored from Trash: "${nameSnapshot}"`,
      entityType: "trash_index",
      entityId: trashId,
    });
    revalidatePath("/trash");
    revalidatePath("/");
    revalidatePath("/tasks");
    revalidatePath("/habits");
    revalidatePath("/calendar");
    revalidatePath("/systems");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function permanentDeleteTrashItem(trashId: string, nameSnapshot: string) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from("trash_index").delete().eq("id", trashId);
  if (error) return { success: false, error: error.message };

  await recordEvent(supabase, {
    actor: "user",
    action: "trash.purged",
    summary: `Permanently purged from Trash: "${nameSnapshot}"`,
    entityType: "trash_index",
  });

  revalidatePath("/trash");
  return { success: true };
}

export async function emptyAllTrash() {
  const supabase = createSupabaseServerClient();
  // Delete all rows in trash_index
  const { error } = await supabase.from("trash_index").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (error) return { success: false, error: error.message };

  await recordEvent(supabase, {
    actor: "user",
    action: "trash.empty_all",
    summary: "Manually emptied entire Trash repository",
    entityType: "trash_index",
  });

  revalidatePath("/trash");
  return { success: true };
}
