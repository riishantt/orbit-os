import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/types";

type ActorEnum = Database["public"]["Enums"]["actor_enum"];

/** Tables covered by the `soft_delete_entity` / `restore_entity` Postgres functions. */
export type TrashableTable =
  | "categories"
  | "subcategories"
  | "sub_subcategories"
  | "tasks"
  | "attachments"
  | "task_occurrences"
  | "habits"
  | "habit_occurrences"
  | "goals"
  | "goal_links"
  | "relationships"
  | "memories"
  | "ai_suggestions"
  | "learning_resources"
  | "course_units";

export interface SoftDeleteInput {
  table: TrashableTable;
  id: string;
  nameSnapshot: string;
  originalLocation?: Json;
  deletedBy: ActorEnum;
  reason?: string;
}

async function getTrashRetentionDays(supabase: SupabaseClient<Database>) {
  const { data } = await supabase
    .from("settings")
    .select("trash_auto_cleanup_days")
    .single();
  return data?.trash_auto_cleanup_days ?? null;
}

/**
 * Soft-deletes a row and writes its trash_index entry atomically via
 * the `soft_delete_entity` Postgres function — this is the only sanctioned
 * way to delete a trashable entity; never call `.update({ deleted_at })`
 * directly on these tables.
 */
export async function softDeleteEntity(
  supabase: SupabaseClient<Database>,
  input: SoftDeleteInput
): Promise<string> {
  const retentionDays = await getTrashRetentionDays(supabase);
  const purgeAt = retentionDays
    ? new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const { data, error } = await supabase.rpc("soft_delete_entity", {
    p_table: input.table,
    p_id: input.id,
    p_entity_type: input.table,
    p_name_snapshot: input.nameSnapshot,
    p_original_location: input.originalLocation ?? null,
    p_deleted_by: input.deletedBy,
    p_reason: input.reason ?? null,
    p_purge_at: purgeAt,
  });

  if (error) {
    throw new Error(`Failed to soft-delete ${input.table} ${input.id}: ${error.message}`);
  }

  return data as string;
}

/** Restores a trashed entity and removes its trash_index row. */
export async function restoreEntity(
  supabase: SupabaseClient<Database>,
  trashId: string
): Promise<void> {
  const { error } = await supabase.rpc("restore_entity", { p_trash_id: trashId });
  if (error) {
    throw new Error(`Failed to restore trash entry ${trashId}: ${error.message}`);
  }
}
