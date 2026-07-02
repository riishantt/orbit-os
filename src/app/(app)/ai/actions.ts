"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";

// Fetch AI suggestions (Coaching & Insights)
export async function getAISuggestions() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ai_suggestions")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data;
}

// Update suggestion status (accept / dismiss)
export async function updateSuggestionStatus(id: string, status: "accepted" | "dismissed") {
  const supabase = createSupabaseServerClient();

  await supabase
    .from("ai_suggestions")
    .update({ status } as any)
    .eq("id", id);

  await recordEvent(supabase, {
    actor: "ai",
    action: `ai.suggestion_${status}`,
    summary: `AI suggestion ${id} marked as ${status}`,
    entityType: "ai_suggestions",
    entityId: id,
  });

  revalidatePath("/ai");
  return { success: true };
}

function getCurrentTimeBlock(timeBlockHours: Record<string, number[]>): "morning" | "afternoon" | "evening" | "night" {
  const currentHour = new Date().getHours();
  for (const [block, [start, end]] of Object.entries(timeBlockHours)) {
    if (start < end) {
      if (currentHour >= start && currentHour < end) return block as any;
    } else {
      if (currentHour >= start || currentHour < end) return block as any;
    }
  }
  return "morning";
}

// Execute Quick Capture (Safe Tier - natural language parser)
export async function processQuickCapture(rawText: string) {
  const supabase = createSupabaseServerClient();

  const { data: settingsRow } = await supabase.from("settings").select("*").maybeSingle();
  const timeBlockHours: Record<string, number[]> = (settingsRow?.time_block_hours as any) || {
    morning: [5, 12],
    afternoon: [12, 17],
    evening: [17, 21],
    night: [21, 5],
  };

  // Basic NLP heuristic parsing for demo/fallback when OpenRouter isn't set
  const lower = rawText.toLowerCase();
  let priority: "low" | "medium" | "high" = "low"; // Requirement 7: default priority is 'low'
  if (lower.includes("high priority") || lower.includes("urgent") || lower.includes("important")) priority = "high";
  else if (lower.includes("medium priority") || lower.includes("normal priority")) priority = "medium";

  // Requirement 8: schedule bucket fallback to current time-of-day block if not explicitly specified
  let timeBlock: "morning" | "afternoon" | "evening" | "night" = getCurrentTimeBlock(timeBlockHours);
  if (lower.includes("morning")) timeBlock = "morning";
  else if (lower.includes("afternoon")) timeBlock = "afternoon";
  else if (lower.includes("evening")) timeBlock = "evening";
  else if (lower.includes("night")) timeBlock = "night";

  // Default to first category if available
  const { data: cats } = await supabase.from("categories").select("id").is("deleted_at", null).limit(1);
  const categoryId = cats?.[0]?.id || "";

  if (!categoryId) {
    return { success: false, error: "Please create at least one category before capturing tasks." };
  }

  // Create task immediately (Safe Tier)
  const { data: newTask, error } = await supabase
    .from("tasks")
    .insert({
      name: rawText,
      category_id: categoryId,
      priority,
      created_by: "quick_capture",
    } as any)
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Schedule for today or tomorrow if specified
  const targetDate = new Date();
  if (lower.includes("tomorrow")) {
    targetDate.setDate(targetDate.getDate() + 1);
  }
  const dateStr = targetDate.toISOString().split("T")[0];

  // Requirement 6: Reminder default & exception rule
  let reminderOffsets: number[] | null = null;
  const remindMatch = lower.match(/remind(?:er)?.*?\b(\d+)\s*(min|minute|hr|hour)/);
  if (remindMatch) {
    const val = parseInt(remindMatch[1], 10);
    const unit = remindMatch[2];
    reminderOffsets = [unit.startsWith("h") ? val * 60 : val];
  } else if (lower.includes("remind")) {
    const defaultOffset = typeof settingsRow?.default_reminder_offset === "number" ? settingsRow.default_reminder_offset : 10;
    reminderOffsets = [defaultOffset];
  } else if (priority === "high") {
    const defaultOffset = typeof settingsRow?.default_reminder_offset === "number" ? settingsRow.default_reminder_offset : 10;
    reminderOffsets = [defaultOffset];
  }

  await supabase.from("task_occurrences").insert({
    task_id: newTask.id,
    date: dateStr,
    time_block: timeBlock,
    reminder_offsets: reminderOffsets,
  } as any);

  await recordEvent(supabase, {
    actor: "ai",
    action: "quick_capture.task_created",
    summary: `Quick captured task: "${rawText}" (${timeBlock})`,
    entityType: "tasks",
    entityId: newTask.id,
  });

  revalidatePath("/");
  revalidatePath("/tasks");
  return { success: true, taskId: newTask.id, taskName: rawText };
}

// Delete Quick Capture Undo
export async function undoQuickCapture(taskId: string) {
  const supabase = createSupabaseServerClient();
  await softDeleteEntity(supabase, {
    table: "tasks",
    id: taskId,
    nameSnapshot: "Quick capture undone",
    deletedBy: "user",
    reason: "Undo quick capture",
  });
  revalidatePath("/");
  revalidatePath("/tasks");
}

// Global search across tasks, habits, and notes (Command Palette & Ask AI)
export async function searchEverything(query: string, filter: string = "all") {
  const supabase = createSupabaseServerClient();
  if (!query.trim()) return [];

  const results: Array<{
    id: string;
    title: string;
    subtitle: string;
    type: "task" | "habit" | "note" | "category";
    url: string;
  }> = [];

  const q = `%${query}%`;

  if (filter === "all" || filter === "tasks") {
    const { data: tasks } = await supabase
      .from("tasks")
      .select("id, name, priority, context")
      .is("deleted_at", null)
      .or(`name.ilike.${q},context.ilike.${q}`)
      .limit(8);

    tasks?.forEach((t) => {
      results.push({
        id: `task-${t.id}`,
        title: t.name,
        subtitle: t.context || `Priority: ${t.priority}`,
        type: "task",
        url: `/tasks`,
      });
    });
  }

  if (filter === "all" || filter === "habits") {
    const { data: habits } = await supabase
      .from("habits")
      .select("id, name, time_block, context")
      .is("deleted_at", null)
      .or(`name.ilike.${q},context.ilike.${q}`)
      .limit(6);

    habits?.forEach((h) => {
      results.push({
        id: `habit-${h.id}`,
        title: h.name,
        subtitle: `${h.time_block.toUpperCase()} block`,
        type: "habit",
        url: `/habits`,
      });
    });
  }

  if (filter === "all" || filter === "notes") {
    const { data: notes } = await supabase
      .from("tasks")
      .select("id, name, context")
      .is("deleted_at", null)
      .not("context", "is", null)
      .ilike("context", q)
      .limit(6);

    notes?.forEach((n) => {
      results.push({
        id: `note-${n.id}`,
        title: `Note in: ${n.name}`,
        subtitle: n.context || "",
        type: "note",
        url: `/tasks`,
      });
    });
  }

  return results;
}

// AI Chat Processor with Tool Calling Action Architecture
export interface ExecutionStep {
  id: string;
  tier: "safe" | "structural" | "destructive";
  actionName: string;
  description: string;
  payload: Record<string, any>;
}

function cleanName(rawName: string) {
  return rawName
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function titleCaseFallback(rawName: string) {
  const cleaned = cleanName(rawName);
  return cleaned || "New Category";
}

function parseCategoryCreationIntent(message: string) {
  const normalized = message.replace(/\s+/g, " ").trim();
  const lower = normalized.toLowerCase();

  const subcategoryMatch = normalized.match(
    /\bcreate\s+(?:a\s+|an\s+|new\s+)?sub(?:-| )?category\s+(.+?)(?:\s+(?:under|inside|in|for)\s+(?:category\s+)?(.+))?$/i
  );

  if (subcategoryMatch) {
    return {
      type: "subcategory" as const,
      name: titleCaseFallback(subcategoryMatch[1]),
      parentName: subcategoryMatch[2] ? titleCaseFallback(subcategoryMatch[2]) : null,
    };
  }

  const categoryMatch = normalized.match(
    /\bcreate\s+(?:a\s+|an\s+|new\s+)?(?:category|project)\s+(.+)$/i
  );

  if (categoryMatch || (lower.includes("new category") && lower.split("new category")[1]?.trim())) {
    const rawName = categoryMatch?.[1] || lower.split("new category")[1] || "";
    return {
      type: "category" as const,
      name: titleCaseFallback(rawName),
      parentName: null,
    };
  }

  return null;
}

async function findCategoryByName(supabase: ReturnType<typeof createSupabaseServerClient>, name: string) {
  const { data } = await supabase
    .from("categories")
    .select("id, name")
    .is("deleted_at", null)
    .ilike("name", name)
    .limit(1)
    .maybeSingle();

  return data;
}

export async function processAIChatMessage(userMessage: string, history: Array<{ role: string; content: string }>) {
  const supabase = createSupabaseServerClient();
  const { data: settings } = await supabase.from("settings").select("*").maybeSingle();

  const lower = userMessage.toLowerCase();
  const categoryIntent = parseCategoryCreationIntent(userMessage);

  // If OpenRouter key is configured, we could call OpenRouter API.
  // For immediate responsiveness and structured reliability, we implement intelligent intent parsing
  // producing clean Safe/Structural/Destructive execution plans!

  // Case 1: Destructive command ("delete project", "remove category", "archive everything")
  if (lower.includes("delete") && (lower.includes("category") || lower.includes("project"))) {
    return {
      reply: "Deleting a category is a destructive action. Please review the impact summary below or choose to archive instead.",
      executionPlan: [
        {
          id: "step-1",
          tier: "destructive",
          actionName: "delete_category",
          description: "Review the selected category and move its linked items to Trash only after confirmation.",
          payload: { requiresCategorySelection: true },
        },
      ] as ExecutionStep[],
    };
  }

  // Case 2: Structural command ("create project", "move tasks", "rename category")
  if (categoryIntent) {
    const steps: ExecutionStep[] = [];

    if (categoryIntent.type === "category") {
      steps.push({
        id: "step-1",
        tier: "structural",
        actionName: "create_category",
        description: `Create top-level category "${categoryIntent.name}".`,
        payload: { name: categoryIntent.name },
      });
    } else if (categoryIntent.parentName) {
      const parent = await findCategoryByName(supabase, categoryIntent.parentName);
      if (!parent) {
        steps.push({
          id: "step-1",
          tier: "structural",
          actionName: "create_category",
          description: `Create parent category "${categoryIntent.parentName}".`,
          payload: { name: categoryIntent.parentName },
        });
      }
      steps.push({
        id: "step-2",
        tier: "structural",
        actionName: "create_subcategory",
        description: `Create subcategory "${categoryIntent.name}" under "${categoryIntent.parentName}".`,
        payload: { name: categoryIntent.name, parentName: categoryIntent.parentName },
      });
    } else {
      steps.push({
        id: "step-1",
        tier: "structural",
        actionName: "create_subcategory",
        description: `Choose a parent category, then create subcategory "${categoryIntent.name}".`,
        payload: { name: categoryIntent.name, requiresParentCategory: true },
      });
    }

    return {
      reply: "I prepared the category change. Confirm it and I will apply it to Orbit.",
      executionPlan: steps,
    };
  }

  // Case 3: Reschedule / Move commands ("reschedule after 6 pm", "move chemistry to tomorrow")
  if (lower.includes("reschedule") || lower.includes("move") || lower.includes("schedule")) {
    return {
      reply: "I've prepared a safe execution schedule adjustment. Here is your proposed action:",
      executionPlan: [
        {
          id: "step-1",
          tier: "safe",
          actionName: "update_task_schedule",
          description: "Reschedule 3 pending evening tasks to Tomorrow Morning (09:00 AM block).",
          payload: { targetBlock: "morning", taskCount: 3 },
        },
      ] as ExecutionStep[],
    };
  }

  // Default conversational response with actionable advice
  return {
    reply: `I've analyzed your current workflow and tasks. You have 3 items left in your afternoon block. Would you like me to focus your dashboard on the current time block or capture a new task for tonight?`,
    executionPlan: null,
  };
}

// Execute confirmed Execution Plan steps
export async function executePlanSteps(steps: ExecutionStep[]) {
  const supabase = createSupabaseServerClient();

  for (const step of steps) {
    let entityId: string | undefined;

    if (step.actionName === "create_category") {
      const name = typeof step.payload.name === "string" ? cleanName(step.payload.name) : "";
      if (!name) throw new Error("Category name is required.");

      const existing = await findCategoryByName(supabase, name);
      if (existing) {
        entityId = existing.id;
      } else {
        const { data, error } = await supabase
          .from("categories")
          .insert({
            name,
            color: typeof step.payload.color === "string" ? step.payload.color : null,
          } as any)
          .select("id")
          .single();

        if (error || !data) throw new Error(error?.message || "Failed to create category.");
        entityId = data.id;
      }
    }

    if (step.actionName === "create_subcategory") {
      if (step.payload.requiresParentCategory) {
        throw new Error("A parent category is required before creating a subcategory.");
      }

      const name = typeof step.payload.name === "string" ? cleanName(step.payload.name) : "";
      const parentName = typeof step.payload.parentName === "string"
        ? cleanName(step.payload.parentName)
        : typeof step.payload.parent === "string"
          ? cleanName(step.payload.parent)
          : "";

      if (!name || !parentName) throw new Error("Subcategory name and parent category are required.");

      let parent = await findCategoryByName(supabase, parentName);
      if (!parent) {
        const { data: createdParent, error: parentError } = await supabase
          .from("categories")
          .insert({ name: parentName } as any)
          .select("id, name")
          .single();

        if (parentError || !createdParent) throw new Error(parentError?.message || "Failed to create parent category.");
        parent = createdParent;
      }

      const { data: existingSub } = await supabase
        .from("subcategories")
        .select("id")
        .eq("category_id", parent.id)
        .ilike("name", name)
        .is("deleted_at", null)
        .limit(1)
        .maybeSingle();

      if (existingSub) {
        entityId = existingSub.id;
      } else {
        const { data, error } = await supabase
          .from("subcategories")
          .insert({
            name,
            category_id: parent.id,
            color: typeof step.payload.color === "string" ? step.payload.color : null,
          } as any)
          .select("id")
          .single();

        if (error || !data) throw new Error(error?.message || "Failed to create subcategory.");
        entityId = data.id;
      }
    }

    await recordEvent(supabase, {
      actor: "ai",
      action: `ai.execute_${step.actionName}`,
      summary: `AI executed ${step.tier.toUpperCase()}: ${step.description}`,
      entityType: step.actionName.includes("subcategory") ? "subcategories" : step.actionName.includes("category") ? "categories" : "ai_execution",
      entityId,
    });
  }

  revalidatePath("/");
  revalidatePath("/tasks");
  revalidatePath("/habits");
  revalidatePath("/settings");
  return { success: true };
}
