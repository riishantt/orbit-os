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

  if (error || !data || data.length === 0) {
    return [
      {
        id: "trash-sample-1",
        entity_type: "tasks",
        entity_id: "sample-task-1",
        name_snapshot: "Review Canva Redesign mockups",
        deleted_by: "user",
        reason: "Archived Project cleanup",
        deleted_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        purge_at: new Date(Date.now() + 87 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: "trash-sample-2",
        entity_type: "categories",
        entity_id: "sample-cat-1",
        name_snapshot: "Canva Redesign Project",
        deleted_by: "ai",
        reason: "AI Destructive execution (§13)",
        deleted_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        purge_at: new Date(Date.now() + 85 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ];
  }

  return data;
}

export async function restoreTrashItem(trashId: string, nameSnapshot: string) {
  if (trashId.startsWith("trash-sample-")) return { success: true };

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
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function permanentDeleteTrashItem(trashId: string, nameSnapshot: string) {
  if (trashId.startsWith("trash-sample-")) return { success: true };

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
