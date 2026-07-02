import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/types";

type ActorEnum = Database["public"]["Enums"]["actor_enum"];

export interface RecordEventInput {
  actor: ActorEnum;
  action: string;
  summary: string;
  entityType?: string;
  entityId?: string;
  metadata?: Json;
}

/**
 * Every mutation in Orbit writes an `events` row (§5.5, §16 decision 15) —
 * call this from every Server Action / Route Handler that creates, updates,
 * or deletes anything, starting in Phase 1, so Activity Log/Dashboard/
 * Notification Center never need a retrofit.
 */
export async function recordEvent(
  supabase: SupabaseClient<Database>,
  input: RecordEventInput
) {
  const { error } = await supabase.from("events").insert({
    actor: input.actor,
    action: input.action,
    summary: input.summary,
    entity_type: input.entityType ?? null,
    entity_id: input.entityId ?? null,
    metadata: input.metadata ?? null,
  });

  if (error) {
    throw new Error(`Failed to record event "${input.action}": ${error.message}`);
  }
}
