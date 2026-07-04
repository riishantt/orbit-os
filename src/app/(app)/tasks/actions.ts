"use server";

import { revalidatePath } from "next/cache";
import { toDateString } from "@/lib/time-blocks";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";

import type { PriorityEnum, TimeBlockEnum } from "@/lib/supabase/types";

export interface CategoryTreeItem {
  id: string;
  name: string;
  color: string | null;
  sort_order: number;
  subcategories: {
    id: string;
    category_id: string;
    name: string;
    color: string | null;
    sort_order: number;
    sub_subcategories: {
      id: string;
      subcategory_id: string;
      name: string;
      color: string | null;
      sort_order: number;
    }[];
  }[];
}

export async function getCategoryTree(): Promise<CategoryTreeItem[]> {
  const supabase = createSupabaseServerClient();
  const [catsRes, subcatsRes, subsubcatsRes] = await Promise.all([
    supabase.from("categories").select("*").is("deleted_at", null).order("sort_order"),
    supabase.from("subcategories").select("*").is("deleted_at", null).order("sort_order"),
    supabase.from("sub_subcategories").select("*").is("deleted_at", null).order("sort_order"),
  ]);

  const cats = catsRes.data || [];
  const subcats = subcatsRes.data || [];
  const subsubcats = subsubcatsRes.data || [];

  return cats.map((cat) => ({
    ...cat,
    subcategories: subcats
      .filter((sub) => sub.category_id === cat.id)
      .map((sub) => ({
        ...sub,
        sub_subcategories: subsubcats.filter((ss) => ss.subcategory_id === sub.id),
      })),
  }));
}

export async function getTasks({
  categoryId,
  subcategoryId,
  subSubcategoryId,
  showArchived = false,
}: {
  categoryId?: string | null;
  subcategoryId?: string | null;
  subSubcategoryId?: string | null;
  showArchived?: boolean;
} = {}) {
  const supabase = createSupabaseServerClient();
  let query = supabase
    .from("tasks")
    .select(`
      *,
      category:categories(id, name, color),
      subcategory:subcategories(id, name, color),
      sub_subcategory:sub_subcategories(id, name, color)
    `)
    .is("deleted_at", null)
    .eq("archived", showArchived);

  if (categoryId) query = query.eq("category_id", categoryId);
  if (subcategoryId) query = query.eq("subcategory_id", subcategoryId);
  if (subSubcategoryId) query = query.eq("sub_subcategory_id", subSubcategoryId);

  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  // Sort by priority (high > medium > low)
  const prioWeight: Record<string, number> = { high: 3, medium: 2, low: 1 };
  return (data || []).sort((a, b) => (prioWeight[b.priority] || 0) - (prioWeight[a.priority] || 0));
}

// Returns every non-deleted task (active AND archived) in one query, so the
// client can toggle the archived view instantly without a refetch. This
// used to take a `showArchived` param and do `.eq("archived", showArchived)`,
// which — despite callers passing `true` expecting "both" — actually
// filtered the query down to ONLY archived tasks, since `showArchived`
// wasn't a "include archived" flag, it was an exact-match filter. That
// meant every active task was excluded before it ever reached the client,
// so nothing appeared in the default (non-archived) view. Removed the
// filter entirely; archived/active splitting is already handled client-side.
export async function getAllTasksForKanban() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tasks")
    .select(`
      *,
      category:categories(id, name, color),
      subcategory:subcategories(id, name, color),
      sub_subcategory:sub_subcategories(id, name, color),
      task_occurrences(id, date, completed_at, time_block)
    `)
    .is("deleted_at", null);

  if (error) throw new Error(error.message);
  return data || [];
}

function getCurrentTimeBlock(timeBlockHours: Record<string, number[]>): TimeBlockEnum {
  const currentHour = new Date().getHours();
  for (const [block, [start, end]] of Object.entries(timeBlockHours)) {
    if (start < end) {
      if (currentHour >= start && currentHour < end) return block as TimeBlockEnum;
    } else {
      if (currentHour >= start || currentHour < end) return block as TimeBlockEnum;
    }
  }
  return "morning";
}

export async function createTask(input: {
  name: string;
  categoryId: string;
  subcategoryId?: string | null;
  subSubcategoryId?: string | null;
  priority?: PriorityEnum;
  context?: string | null;
  scheduledDate?: string | null;
  timeBlock?: TimeBlockEnum | null;
  dueTime?: string | null;
  reminderOffsets?: number[] | null;
}) {
  const supabase = createSupabaseServerClient();
  const priority: PriorityEnum = input.priority || "low";

  const { data: settingsRow } = await supabase
    .from("settings")
    .select("*")
    .single();

  const timeBlockHours: Record<string, number[]> = (settingsRow?.time_block_hours as any) || {
    morning: [5, 12],
    afternoon: [12, 17],
    evening: [17, 21],
    night: [21, 5],
  };

  const scheduledDate = input.scheduledDate || toDateString();
  const timeBlock: TimeBlockEnum = input.timeBlock || getCurrentTimeBlock(timeBlockHours);

  let reminderOffsets: number[] | null = null;
  if (input.reminderOffsets !== undefined) {
    reminderOffsets = input.reminderOffsets;
  } else if (priority === "high") {
    const defaultOffset = typeof settingsRow?.default_reminder_offset === "number" ? settingsRow.default_reminder_offset : 10;
    reminderOffsets = [defaultOffset];
  }

  const { data: task, error } = await supabase
    .from("tasks")
    .insert({
      name: input.name,
      category_id: input.categoryId,
      subcategory_id: input.subcategoryId || null,
      sub_subcategory_id: input.subSubcategoryId || null,
      priority,
      context: input.context || null,
      archived: false,
      archived_at: null,
      created_by: "user",
    })
    .select()
    .single();

  if (error || !task) throw new Error(error?.message || "Failed to create task");

  await recordEvent(supabase, {
    actor: "user",
    action: "task.created",
    summary: `Created task "${task.name}" (${priority})`,
    entityType: "task",
    entityId: task.id,
  });

  const { error: occError } = await supabase.from("task_occurrences").insert({
    task_id: task.id,
    date: scheduledDate,
    time_block: timeBlock,
    due_time: input.dueTime || null,
    reminder_offsets: reminderOffsets,
  });

  if (occError) {
    console.error("Failed to insert task occurrence:", occError);
    throw new Error(occError.message || "Failed to create task occurrence");
  }

  revalidatePath("/");
  revalidatePath("/tasks");
  revalidatePath("/calendar");
  return task;
}

export async function updateTaskCategory(taskId: string, categoryId: string) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase
    .from("tasks")
    .update({
      category_id: categoryId,
      subcategory_id: null,
      sub_subcategory_id: null,
    })
    .eq("id", taskId);

  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: "task.moved",
    summary: `Moved task to category ${categoryId}`,
    entityType: "task",
    entityId: taskId,
  });

  revalidatePath("/tasks");
  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function toggleTaskArchive(taskId: string, archived: boolean) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase
    .from("tasks")
    .update({
      archived,
      archived_at: archived ? new Date().toISOString() : null,
    })
    .eq("id", taskId);

  if (error) throw new Error(error.message);

  await recordEvent(supabase, {
    actor: "user",
    action: archived ? "task.archived" : "task.unarchived",
    summary: `${archived ? "Archived" : "Unarchived"} task`,
    entityType: "task",
    entityId: taskId,
  });

  revalidatePath("/tasks");
  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function deleteTask(taskId: string, taskName: string) {
  const supabase = createSupabaseServerClient();
  await softDeleteEntity(supabase, {
    table: "tasks",
    id: taskId,
    nameSnapshot: taskName,
    deletedBy: "user",
  });

  await recordEvent(supabase, {
    actor: "user",
    action: "task.deleted",
    summary: `Deleted task "${taskName}"`,
    entityType: "task",
    entityId: taskId,
  });

  revalidatePath("/tasks");
  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function addTaskToToday(taskId: string, timeBlock: TimeBlockEnum) {
  const supabase = createSupabaseServerClient();
  const today = toDateString();

  // Check if already exists today
  const { data: existing } = await supabase
    .from("task_occurrences")
    .select("id, time_block")
    .eq("task_id", taskId)
    .eq("date", today)
    .is("deleted_at", null)
    .maybeSingle();

  if (existing) {
    if (existing.time_block !== timeBlock) {
      await supabase
        .from("task_occurrences")
        .update({ time_block: timeBlock })
        .eq("id", existing.id);
    }
  } else {
    await supabase.from("task_occurrences").insert({
      task_id: taskId,
      date: today,
      time_block: timeBlock,
    });
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "task.scheduled_today",
    summary: `Added task to Today (${timeBlock})`,
    entityType: "task",
    entityId: taskId,
  });

  revalidatePath("/");
  revalidatePath("/tasks");
  revalidatePath("/calendar");
}
