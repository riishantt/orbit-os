"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { toDateString } from "@/lib/time-blocks";
import { softDeleteEntity } from "@/lib/db/trash";
import type { TimeBlockEnum } from "@/lib/supabase/types";

export interface CourseUnit {
  id: string;
  resource_id: string;
  unit_number: number;
  title: string;
  duration_minutes: number | null;
  transcript_summary: string | null;
  status: "not_started" | "in_progress" | "completed";
  scheduled_date: string | null;
  task_id: string | null;
  task_occurrence_id: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LearningResource {
  id: string;
  title: string;
  type: "playlist" | "course" | "paper" | "pdf" | "article" | "book" | "other";
  status: "not_started" | "in_progress" | "completed" | "archived";
  url: string | null;
  description: string | null;
  total_units: number | null;
  total_minutes: number | null;
  target_date: string | null;
  preferred_time_block: TimeBlockEnum;
  task_category_id: string | null;
  created_at: string;
  updated_at: string;
  course_units?: CourseUnit[];
}

export async function getLearningResources(): Promise<LearningResource[]> {
  const supabase = createSupabaseServerClient();
  const [resRes, unitsRes] = await Promise.all([
    supabase
      .from("learning_resources" as any)
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("course_units" as any)
      .select("*")
      .is("deleted_at", null)
      .order("unit_number", { ascending: true }),
  ]);

  const resources = (resRes.data || []) as unknown as LearningResource[];
  const units = (unitsRes.data || []) as unknown as CourseUnit[];

  return resources.map((r) => ({
    ...r,
    course_units: units.filter((u) => u.resource_id === r.id),
  }));
}

export async function createLearningResource(input: {
  title: string;
  type?: LearningResource["type"];
  url?: string;
  description?: string;
  totalUnits?: number;
  totalMinutes?: number;
  targetDate?: string;
  preferredTimeBlock?: TimeBlockEnum;
  units?: {
    unit_number: number;
    title: string;
    duration_minutes?: number;
    transcript_summary?: string;
  }[];
}): Promise<LearningResource> {
  const supabase = createSupabaseServerClient();
  const { data: resource, error } = await supabase
    .from("learning_resources" as any)
    .insert({
      title: input.title,
      type: input.type || "course",
      url: input.url || null,
      description: input.description || null,
      total_units: input.totalUnits || (input.units ? input.units.length : 0),
      total_minutes: input.totalMinutes || 0,
      target_date: input.targetDate || null,
      preferred_time_block: input.preferredTimeBlock || "afternoon",
      status: "not_started",
    })
    .select()
    .single();

  if (error || !resource) {
    throw new Error(error?.message || "Failed to create learning resource");
  }

  const resObj = resource as unknown as LearningResource;

  if (input.units && input.units.length > 0) {
    const unitInserts = input.units.map((u) => ({
      resource_id: resObj.id,
      unit_number: u.unit_number,
      title: u.title,
      duration_minutes: u.duration_minutes || null,
      transcript_summary: u.transcript_summary || null,
      status: "not_started",
    }));
    await supabase.from("course_units" as any).insert(unitInserts);
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "learning.created",
    summary: `Created learning goal "${resObj.title}"`,
    entityType: "learning_resource",
    entityId: resObj.id,
  });

  revalidatePath("/learning");
  revalidatePath("/");
  return resObj;
}

export async function updateLearningResource(
  id: string,
  updates: Partial<{
    title: string;
    type: LearningResource["type"];
    status: LearningResource["status"];
    url: string | null;
    description: string | null;
    total_units: number | null;
    total_minutes: number | null;
    target_date: string | null;
    preferred_time_block: TimeBlockEnum;
  }>
) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase
    .from("learning_resources" as any)
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/learning");
  revalidatePath("/");
}

export async function deleteLearningResource(id: string, title: string) {
  const supabase = createSupabaseServerClient();
  await softDeleteEntity(supabase, {
    table: "learning_resources",
    id,
    nameSnapshot: title,
    deletedBy: "user",
  });

  await recordEvent(supabase, {
    actor: "user",
    action: "learning.deleted",
    summary: `Deleted learning resource "${title}"`,
    entityType: "learning_resource",
    entityId: id,
  });

  revalidatePath("/learning");
  revalidatePath("/");
}

export async function createCourseUnit(input: {
  resource_id: string;
  unit_number: number;
  title: string;
  duration_minutes?: number;
  transcript_summary?: string;
}) {
  const supabase = createSupabaseServerClient();
  const { data: unit, error } = await supabase
    .from("course_units" as any)
    .insert({
      resource_id: input.resource_id,
      unit_number: input.unit_number,
      title: input.title,
      duration_minutes: input.duration_minutes || null,
      transcript_summary: input.transcript_summary || null,
      status: "not_started",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/learning");
  return unit;
}

export async function updateCourseUnitStatus(
  unitId: string,
  status: "not_started" | "in_progress" | "completed"
) {
  const supabase = createSupabaseServerClient();
  const now = status === "completed" ? new Date().toISOString() : null;

  const { data: unit } = await supabase
    .from("course_units" as any)
    .update({
      status,
      completed_at: now,
      updated_at: new Date().toISOString(),
    })
    .eq("id", unitId)
    .select()
    .single();

  if (unit) {
    const u = unit as unknown as CourseUnit;
    if (status === "completed" && u.task_occurrence_id) {
      await supabase
        .from("task_occurrences")
        .update({ completed_at: now })
        .eq("id", u.task_occurrence_id);
    }
  }

  revalidatePath("/learning");
  revalidatePath("/");
  revalidatePath("/tasks");
}

export async function autoScheduleCourse(resourceId: string): Promise<{ scheduledCount: number }> {
  const supabase = createSupabaseServerClient();
  const { data: resource } = await supabase
    .from("learning_resources" as any)
    .select("*")
    .eq("id", resourceId)
    .single();

  if (!resource) throw new Error("Learning resource not found");
  const resObj = resource as unknown as LearningResource;

  const { data: units } = await supabase
    .from("course_units" as any)
    .select("*")
    .eq("resource_id", resourceId)
    .is("deleted_at", null)
    .neq("status", "completed")
    .order("unit_number", { ascending: true });

  if (!units || units.length === 0) {
    return { scheduledCount: 0 };
  }

  let targetDateStr = resObj.target_date;
  if (!targetDateStr) {
    const d = new Date();
    d.setDate(d.getDate() + Math.max(units.length, 7));
    targetDateStr = toDateString(d);
  }

  // Ensure a "Learning" category exists under Tasks
  let categoryId = resObj.task_category_id;
  if (!categoryId) {
    const { data: existingCats } = await supabase
      .from("categories")
      .select("id")
      .is("deleted_at", null)
      .ilike("name", "learning");
    if (existingCats && existingCats.length > 0) {
      categoryId = existingCats[0].id;
    } else {
      const { data: newCat } = await supabase
        .from("categories")
        .insert({
          name: "Learning",
          color: "#3B82F6",
          sort_order: 10,
        })
        .select()
        .single();
      if (newCat) categoryId = newCat.id;
    }

    if (categoryId) {
      await supabase
        .from("learning_resources" as any)
        .update({ task_category_id: categoryId })
        .eq("id", resourceId);
    }
  }

  const today = new Date();
  const todayStr = toDateString(today);
  const targetDate = new Date(targetDateStr);
  const diffDays = Math.max(1, Math.ceil((targetDate.getTime() - today.getTime()) / (1000 * 3600 * 24)) + 1);

  let scheduledCount = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i] as unknown as CourseUnit;
    const dayOffset = Math.floor((i / units.length) * diffDays);
    const scheduleDateObj = new Date();
    scheduleDateObj.setDate(today.getDate() + dayOffset);
    const schedDate = toDateString(scheduleDateObj);

    const durationStr = u.duration_minutes ? ` (${u.duration_minutes} min)` : "";
    const taskName = `${resObj.title} — Unit ${u.unit_number}: ${u.title}${durationStr}`;

    const { data: task } = await supabase
      .from("tasks")
      .insert({
        name: taskName,
        category_id: categoryId || (await getFallbackCategoryId(supabase)),
        priority: "medium",
        context: u.transcript_summary || `Learning resource: ${resObj.title}\nURL: ${resObj.url || "N/A"}`,
        archived: false,
        created_by: "ai",
        course_total_units: resObj.total_units || units.length,
        course_source_url: resObj.url || null,
      })
      .select()
      .single();

    if (task) {
      const { data: occ } = await supabase
        .from("task_occurrences")
        .insert({
          task_id: task.id,
          date: schedDate,
          time_block: resObj.preferred_time_block || "afternoon",
        })
        .select()
        .single();

      await supabase
        .from("course_units" as any)
        .update({
          scheduled_date: schedDate,
          task_id: task.id,
          task_occurrence_id: occ?.id || null,
        })
        .eq("id", u.id);

      scheduledCount++;
    }
  }

  await recordEvent(supabase, {
    actor: "ai",
    action: "learning.auto_scheduled",
    summary: `Auto-scheduled ${scheduledCount} units for "${resObj.title}" across Daily Flow up to ${targetDateStr}`,
    entityType: "learning_resource",
    entityId: resObj.id,
  });

  revalidatePath("/learning");
  revalidatePath("/");
  revalidatePath("/tasks");

  return { scheduledCount };
}

async function getFallbackCategoryId(supabase: any): Promise<string> {
  const { data } = await supabase.from("categories").select("id").is("deleted_at", null).limit(1);
  return data?.[0]?.id || "";
}
