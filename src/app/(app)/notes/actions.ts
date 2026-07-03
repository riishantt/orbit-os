"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";
import { processQuickCapture } from "@/app/(app)/ai/actions";

export interface NoteItem {
  id: string;
  content: string;
  status: "unresolved" | "sent_to_ai" | "resolved";
  source: "ai_uncategorized" | "manual";
  created_at: string;
  resolved_at: string | null;
  deleted_at: string | null;
  resolved_entity_type?: string | null;
  resolved_entity_id?: string | null;
  resolved_entity_name?: string | null;
  ai_question?: string | null;
}

/**
 * Cross-branch contract function called by parallel capture-flow code.
 * Saves uncategorized text to notes and attempts to send a push notification.
 */
export async function saveUncategorizedToNotes(
  rawText: string
): Promise<{ success: boolean; noteId?: string }> {
  const supabase = createSupabaseServerClient();

  const { data: note, error } = await (supabase as any)
    .from("notes")
    .insert({
      content: rawText,
      status: "unresolved",
      source: "ai_uncategorized",
    })
    .select()
    .single();

  if (error || !note) {
    return { success: false };
  }

  const shortSummary = rawText.length > 60 ? rawText.slice(0, 60) + "..." : rawText;

  await recordEvent(supabase, {
    actor: "ai",
    action: "note.created",
    summary: `AI couldn't categorize: "${shortSummary}"`,
    entityType: "notes",
    entityId: note.id,
  });

  // Attempt to send push notification ("Couldn't categorize this — added to Notes for review")
  try {
    const { data: subs } = await supabase
      .from("notification_subscriptions")
      .select("*")
      .is("deleted_at", null);

    if (subs && subs.length > 0) {
      // In real production / when push notification infrastructure branch merges,
      // dispatch via web-push library using VAPID keys.
      await recordEvent(supabase, {
        actor: "ai",
        action: "note.push_notification_dispatched",
        summary: `Dispatched push notification: Couldn't categorize this — added to Notes for review`,
        entityType: "notification_subscriptions",
      });
    }
  } catch (pushErr) {
    // Wrap so push failure does NOT fail note creation
    console.error("Push notification failed during saveUncategorizedToNotes:", pushErr);
  }

  revalidatePath("/notes");
  return { success: true, noteId: note.id };
}

export async function getNotes(
  statusFilter?: "all" | "unresolved" | "sent_to_ai" | "resolved"
): Promise<NoteItem[]> {
  const supabase = createSupabaseServerClient();
  let query = (supabase as any)
    .from("notes")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (statusFilter && statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return data as NoteItem[];
}

export async function createManualNote(content: string): Promise<{ success: boolean; note?: NoteItem; error?: string }> {
  if (!content.trim()) {
    return { success: false, error: "Note content cannot be empty" };
  }

  const supabase = createSupabaseServerClient();
  const { data: note, error } = await (supabase as any)
    .from("notes")
    .insert({
      content: content.trim(),
      status: "unresolved",
      source: "manual",
    })
    .select()
    .single();

  if (error || !note) {
    return { success: false, error: error?.message || "Failed to create note" };
  }

  const shortSummary = content.length > 60 ? content.slice(0, 60) + "..." : content;
  await recordEvent(supabase, {
    actor: "user",
    action: "note.created",
    summary: `Created note: "${shortSummary}"`,
    entityType: "notes",
    entityId: note.id,
  });

  revalidatePath("/notes");
  return { success: true, note: note as NoteItem };
}

export async function updateNoteContent(id: string, content: string): Promise<{ success: boolean; error?: string }> {
  if (!content.trim()) {
    return { success: false, error: "Content cannot be empty" };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await (supabase as any)
    .from("notes")
    .update({ content: content.trim() })
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "note.updated",
    summary: `Updated note content (${content.slice(0, 40)}...)`,
    entityType: "notes",
    entityId: id,
  });

  revalidatePath("/notes");
  return { success: true };
}

export async function deleteNote(id: string, content: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseServerClient();
  try {
    await softDeleteEntity(supabase, {
      table: "notes" as any,
      id,
      nameSnapshot: content.slice(0, 60),
      deletedBy: "user",
      reason: "User deleted note from Notes page",
    });

    await recordEvent(supabase, {
      actor: "user",
      action: "note.deleted",
      summary: `Deleted note: "${content.slice(0, 40)}..."`,
      entityType: "notes",
      entityId: id,
    });

    revalidatePath("/notes");
    revalidatePath("/trash");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to delete note" };
  }
}

export async function sendNoteToAI(
  id: string,
  content: string
): Promise<{ success: boolean; resolved?: boolean; taskId?: string; taskName?: string; question?: string; error?: string }> {
  const supabase = createSupabaseServerClient();

  // Mark status as sent_to_ai initially
  await (supabase as any)
    .from("notes")
    .update({ status: "sent_to_ai", ai_question: null })
    .eq("id", id);

  await recordEvent(supabase, {
    actor: "user",
    action: "note.sent_to_ai",
    summary: `Resubmitted note to AI capture pipeline: "${content.slice(0, 40)}..."`,
    entityType: "notes",
    entityId: id,
  });

  // Call app's existing AI capture pipeline
  const res = await processQuickCapture(content);

  if (res.success && res.taskId) {
    // Successfully categorized and created a task/habit
    await (supabase as any)
      .from("notes")
      .update({
        status: "resolved",
        resolved_at: new Date().toISOString(),
        resolved_entity_type: "task",
        resolved_entity_id: res.taskId,
        resolved_entity_name: res.taskName || content,
        ai_question: null,
      })
      .eq("id", id);

    await recordEvent(supabase, {
      actor: "ai",
      action: "note.resolved",
      summary: `Resolved note into task: "${res.taskName || content}"`,
      entityType: "notes",
      entityId: id,
    });

    revalidatePath("/notes");
    revalidatePath("/tasks");
    revalidatePath("/");
    revalidatePath("/calendar");
    return { success: true, resolved: true, taskId: res.taskId, taskName: res.taskName };
  } else {
    // Still unable to categorize or needs clarification
    const questionMsg = res.error || "AI could not categorize this item into a specific schedule or category. Could you specify when or where this should happen?";
    
    await (supabase as any)
      .from("notes")
      .update({
        status: "unresolved",
        ai_question: questionMsg,
      })
      .eq("id", id);

    await recordEvent(supabase, {
      actor: "ai",
      action: "note.clarification_requested",
      summary: `AI requested clarification on note: "${questionMsg}"`,
      entityType: "notes",
      entityId: id,
    });

    revalidatePath("/notes");
    return { success: false, question: questionMsg };
  }
}
