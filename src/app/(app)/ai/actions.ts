"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { softDeleteEntity } from "@/lib/db/trash";
import { getCategoryTree } from "@/app/(app)/tasks/actions";

// Voice commands for acting on an existing task by spoken name ("mark buy
// groceries as done", "delete the dentist task"). Both actions are
// reversible (completion can be unchecked, deletion goes to Trash), so they
// execute immediately rather than needing a review-modal round-trip like new
// task creation does.
export type VoiceTaskCommandResult =
  | { status: "done"; taskName: string }
  | { status: "not_found" }
  | { status: "ambiguous"; matches: string[] };

function parseVoiceTaskCommand(rawText: string): { action: "complete" | "delete"; query: string } | null {
  const trimmed = rawText.trim();

  const completeMatch = trimmed.match(
    /^(?:please\s+)?(?:mark\s+)?(?:complete|finish|done with|mark)\s+(?:the\s+)?(.+?)(?:\s+as\s+(?:done|complete|finished))?$/i
  );
  if (completeMatch && /\b(complete|finish|done)\b/i.test(trimmed)) {
    return { action: "complete", query: completeMatch[1].replace(/\btask\b/gi, "").trim() };
  }

  const deleteMatch = trimmed.match(/^(?:please\s+)?(?:delete|remove|cancel)\s+(?:the\s+)?(.+)$/i);
  if (deleteMatch && /\btask\b/i.test(trimmed)) {
    return { action: "delete", query: deleteMatch[1].replace(/\btask\b/gi, "").trim() };
  }

  return null;
}

export async function tryResolveVoiceTaskCommand(rawText: string): Promise<VoiceTaskCommandResult | null> {
  const parsed = parseVoiceTaskCommand(rawText);
  if (!parsed || !parsed.query) return null;

  const supabase = createSupabaseServerClient();
  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, name")
    .is("deleted_at", null)
    .eq("archived", false)
    .ilike("name", `%${parsed.query}%`);

  if (!tasks || tasks.length === 0) return { status: "not_found" };
  if (tasks.length > 1) return { status: "ambiguous", matches: tasks.map((t) => t.name) };

  const task = tasks[0];

  if (parsed.action === "delete") {
    await softDeleteEntity(supabase, { table: "tasks", id: task.id, nameSnapshot: task.name, deletedBy: "user" });
    await recordEvent(supabase, {
      actor: "user",
      action: "task.deleted",
      summary: `Deleted task "${task.name}" via voice`,
      entityType: "task",
      entityId: task.id,
    });
  } else {
    const { data: occ } = await supabase
      .from("task_occurrences")
      .select("id")
      .eq("task_id", task.id)
      .is("deleted_at", null)
      .is("completed_at", null)
      .order("date", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (occ) {
      await supabase.from("task_occurrences").update({ completed_at: new Date().toISOString() }).eq("id", occ.id);
    }
    await recordEvent(supabase, {
      actor: "user",
      action: "task.completed",
      summary: `Completed task "${task.name}" via voice`,
      entityType: "task",
      entityId: task.id,
    });
  }

  revalidatePath("/tasks");
  revalidatePath("/");
  return { status: "done", taskName: task.name };
}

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

  const draft = await parseTaskDraftFromText(rawText);

  if (!draft.categoryId) {
    return { success: false, error: "Please create at least one category before capturing tasks." };
  }

  // Create task immediately (Safe Tier)
  const { data: newTask, error } = await supabase
    .from("tasks")
    .insert({
      name: draft.name,
      category_id: draft.categoryId,
      subcategory_id: draft.subcategoryId || null,
      sub_subcategory_id: draft.subSubcategoryId || null,
      priority: draft.priority,
      created_by: "quick_capture",
    } as any)
    .select()
    .single();

  if (error || !newTask) {
    return { success: false, error: error?.message || "Failed to create task." };
  }

  let reminderOffsets: number[] | null = null;
  if (draft.reminderVal === "none") {
    reminderOffsets = null;
  } else if (draft.reminderVal !== "default") {
    const parsedOffset = parseInt(draft.reminderVal, 10);
    if (!isNaN(parsedOffset)) reminderOffsets = [parsedOffset];
  } else {
    const { data: settingsRow } = await supabase.from("settings").select("*").maybeSingle();
    const defaultOffset = typeof settingsRow?.default_reminder_offset === "number" ? settingsRow.default_reminder_offset : 10;
    if (draft.priority === "high" || /\bremind/i.test(rawText)) {
      reminderOffsets = [defaultOffset];
    }
  }

  await supabase.from("task_occurrences").insert({
    task_id: newTask.id,
    date: draft.scheduledDate,
    time_block: draft.timeBlock,
    reminder_offsets: reminderOffsets,
  } as any);

  await recordEvent(supabase, {
    actor: "ai",
    action: "quick_capture.task_created",
    summary: `Quick captured task: "${draft.name}" (${draft.timeBlock})`,
    entityType: "tasks",
    entityId: newTask.id,
  });

  revalidatePath("/");
  revalidatePath("/tasks");
  return { success: true, taskId: newTask.id, taskName: draft.name };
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

// Parse a raw voice/text capture into a task draft WITHOUT inserting it —
// used to pre-fill the Add Task modal for the user to review/edit/approve.
function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fuzzyNameMatch(text: string, name: string, allowPrefix = false): boolean {
  const lowerText = text.toLowerCase();
  const lowerName = name.toLowerCase().trim();
  if (!lowerName) return false;
  if (lowerText.includes(lowerName)) return true;
  if (!allowPrefix || lowerName.length < 5) return false;
  const words = lowerText.split(/[^a-z0-9]+/).filter(Boolean);
  return words.some((w) => w.length >= 5 && (lowerName.startsWith(w) || w.startsWith(lowerName)));
}

function stripNameMention(working: string, name: string): string {
  const namePattern = new RegExp(
    `\\b(?:in|inside|under|to|for|then)?\\s*(?:the\\s+)?${escapeRegExp(name)}\\s*(?:sub-?sub-?category|sub-?category|category)?\\b`,
    "gi"
  );
  if (namePattern.test(working)) return working.replace(namePattern, " ");

  const lowerName = name.toLowerCase();
  return working.replace(/\b[a-zA-Z0-9]+\b/g, (word) => {
    const lw = word.toLowerCase();
    return lw.length >= 5 && (lowerName.startsWith(lw) || lw.startsWith(lowerName)) ? "" : word;
  });
}

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const REMINDER_OPTIONS = [0, 5, 10, 15, 30, 60];

// Turns a raw voice/text capture into a full task draft — every field the
// Add Task modal can hold, not just the name and category.
export async function parseTaskDraftFromText(rawText: string) {
  const supabase = createSupabaseServerClient();
  const { data: settingsRow } = await supabase.from("settings").select("*").maybeSingle();
  const timeBlockHoursSetting: Record<string, number[]> = (settingsRow?.time_block_hours as any) || {
    morning: [5, 12],
    afternoon: [12, 17],
    evening: [17, 21],
    night: [21, 5],
  };

  let working = rawText.trim();

  // --- Extract Explicit Task Name (e.g. named "hello Rishant" / called 'hello Rishant') ---
  let explicitTaskName: string | null = null;
  const quotedNameMatch = working.match(/\b(?:named|called|titled)\s+([“"'])(.+?)\1/i);
  if (quotedNameMatch) {
    explicitTaskName = quotedNameMatch[2].trim();
    working = working.replace(quotedNameMatch[0], " ");
  } else {
    const unquotedNameMatch = working.match(/\b(?:named|called|titled)\s+(.+?)(?:\s+(?:in|under|to|for|with|at|on|by|priority|reminder)\b|$)/i);
    if (unquotedNameMatch) {
      explicitTaskName = unquotedNameMatch[1].trim();
      working = working.replace(unquotedNameMatch[0], " ");
    }
  }

  // --- Extract Explicit Category Mention (e.g. in personal / under work) ---
  let explicitCategoryName: string | null = null;
  const explicitCatMatch = working.match(/\b(?:in|under|to|for)\s+(?:category\s+)?([a-zA-Z0-9\s-_]+?)(?:\s+(?:named|called|titled|with|at|on|by|priority|reminder)\b|$)/i);
  if (explicitCatMatch) {
    explicitCategoryName = explicitCatMatch[1].trim();
    working = working.replace(explicitCatMatch[0], " ");
  }

  // --- Priority ---
  let priority: "low" | "medium" | "high" = "low";
  if (/\b(?:with\s+)?(?:high\s+priority|urgent|important)\b/i.test(working)) {
    priority = "high";
    working = working.replace(/\b(?:with\s+)?(?:high\s+priority|urgent|important)\b/gi, " ");
  } else if (/\b(?:with\s+)?(?:medium|normal)\s+priority\b/i.test(working)) {
    priority = "medium";
    working = working.replace(/\b(?:with\s+)?(?:medium|normal)\s+priority\b/gi, " ");
  } else if (/\b(?:with\s+)?low\s+priority\b/i.test(working)) {
    priority = "low";
    working = working.replace(/\b(?:with\s+)?low\s+priority\b/gi, " ");
  }

  // --- Reminder ---
  let reminderVal = "default";
  let reminderOffsetMinutes: number | null = null;
  if (/\b(?:no\s+reminder|don'?t\s+remind\s*(?:me)?|without\s+(?:a\s+)?reminder)\b/i.test(working)) {
    reminderVal = "none";
    working = working.replace(/\b(?:no\s+reminder|don'?t\s+remind\s*(?:me)?|without\s+(?:a\s+)?reminder)\b/gi, " ");
  } else {
    const reminderPatterns = [
      /\b(?:remind(?:er)?\s*(?:me)?\s*(?:set\s+)?(?:for\s+|at\s+|to\s+)?)?(\d+)\s*(minute|min|m|hour|hr|h)s?\s*(?:before|prior|early|in\s+advance)\b/i,
      /\b(?:set\s+)?(?:a\s+)?(\d+)\s*(minute|min|m|hour|hr|h)s?\s*(?:before\s+)?remind(?:er)?\b/i,
      /\b(?:with\s+)?(?:a\s+)?(?:reminder\s+of\s+|reminder\s+)?(\d+)\s*(minute|min|m|hour|hr|h)s?\b/i,
      /\bremind(?:er)?\s*(?:me)?\s*(?:in\s+|at\s+|for\s+)?(\d+)\s*(minute|min|m|hour|hr|h)s?\b/i,
      /\b(\d+)\s*(minute|min|hour|hr)s?\s+before\b/i,
    ];

    for (const pattern of reminderPatterns) {
      const match = working.match(pattern);
      if (match) {
        let mins = parseInt(match[1], 10);
        const unit = match[2].toLowerCase();
        if (unit.startsWith("h")) mins *= 60;
        reminderOffsetMinutes = mins;
        reminderVal = String(mins);
        working = working.replace(match[0], " ");
        break;
      }
    }

    if (reminderOffsetMinutes === null && /\b(?:remind\s+me|with\s+(?:a\s+)?reminder)\b/i.test(working)) {
      reminderVal = "10";
      working = working.replace(/\b(?:remind\s+me|with\s+(?:a\s+)?reminder)\b/gi, " ");
    }
  }

  // --- Due time, e.g. "at 5pm" / "at 5:30 pm" / "by 17:00" ---
  let dueHour: string | undefined;
  let dueMinute: string | undefined;
  const timeMatch = working.match(/\b(?:at|by)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const meridiem = timeMatch[3]?.toLowerCase();
    if (meridiem === "pm" && hour < 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23) {
      dueHour = hour.toString().padStart(2, "0");
      dueMinute = minute.toString().padStart(2, "0");
    }
    working = working.replace(timeMatch[0], " ");
  }

  // --- Time block ---
  let timeBlock: "morning" | "afternoon" | "evening" | "night" = getCurrentTimeBlock(timeBlockHoursSetting);
  const timeBlockMatch = working.match(/\b(morning|afternoon|evening|night)\b/i);
  if (timeBlockMatch) {
    timeBlock = timeBlockMatch[1].toLowerCase() as typeof timeBlock;
    working = working.replace(timeBlockMatch[0], " ");
  }

  // --- Date ---
  const targetDate = new Date();
  if (/\b(?:by\s+|on\s+)?tomorrow\b/i.test(working)) {
    targetDate.setDate(targetDate.getDate() + 1);
    working = working.replace(/\b(?:by\s+|on\s+)?tomorrow\b/gi, " ");
  } else if (/\b(?:by\s+|on\s+)?today\b/i.test(working)) {
    working = working.replace(/\b(?:by\s+|on\s+)?today\b/gi, " ");
  } else {
    const dayMatch = working.match(/\b(?:by\s+|on\s+)?(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
    const inDaysMatch = working.match(/\bin\s+(\d+)\s+days?\b/i);
    if (dayMatch) {
      const wantsNextWeek = !!dayMatch[1];
      const targetDayIdx = DAY_NAMES.indexOf(dayMatch[2].toLowerCase());
      let diff = (targetDayIdx - targetDate.getDay() + 7) % 7;
      if (diff === 0 || wantsNextWeek) diff += 7;
      targetDate.setDate(targetDate.getDate() + diff);
      working = working.replace(dayMatch[0], " ");
    } else if (inDaysMatch) {
      targetDate.setDate(targetDate.getDate() + parseInt(inDaysMatch[1], 10));
      working = working.replace(inDaysMatch[0], " ");
    }
  }
  const scheduledDate = targetDate.toISOString().split("T")[0];

  // --- Category / subcategory resolution ---
  const tree = await getCategoryTree();
  let categoryId = "";
  let subcategoryId = "";
  let subSubcategoryId = "";
  const matchedNames: string[] = [];

  // Check explicitCategoryName first
  if (explicitCategoryName) {
    for (const cat of tree) {
      if (cat.name?.toLowerCase() === explicitCategoryName.toLowerCase()) {
        categoryId = cat.id;
        break;
      }
      for (const sub of cat.subcategories) {
        if (sub.name?.toLowerCase() === explicitCategoryName.toLowerCase()) {
          categoryId = cat.id;
          subcategoryId = sub.id;
          break;
        }
      }
    }

    if (!categoryId) {
      // Auto-create category if requested option
      const cleanName = explicitCategoryName.charAt(0).toUpperCase() + explicitCategoryName.slice(1);
      const { data: newCat } = await supabase.from("categories").insert({ name: cleanName } as any).select("id").single();
      if (newCat) categoryId = newCat.id;
    }
  }

  if (!categoryId) {
    subSubLoop: for (const cat of tree) {
      for (const sub of cat.subcategories) {
        for (const ss of sub.sub_subcategories) {
          if (ss.name && fuzzyNameMatch(working, ss.name)) {
            categoryId = cat.id;
            subcategoryId = sub.id;
            subSubcategoryId = ss.id;
            matchedNames.push(ss.name, sub.name, cat.name);
            break subSubLoop;
          }
        }
      }
    }
  }

  if (!categoryId && !subSubcategoryId) {
    subLoop: for (const cat of tree) {
      for (const sub of cat.subcategories) {
        if (sub.name && fuzzyNameMatch(working, sub.name)) {
          categoryId = cat.id;
          subcategoryId = sub.id;
          matchedNames.push(sub.name, cat.name);
          break subLoop;
        }
      }
    }
  }

  if (!categoryId) {
    const cat = tree.find((c) => c.name && fuzzyNameMatch(working, c.name, true));
    if (cat) {
      categoryId = cat.id;
      matchedNames.push(cat.name);
    }
  }

  if (!categoryId) {
    if (tree[0]?.id) {
      categoryId = tree[0].id;
    } else {
      const { data: newCat } = await supabase.from("categories").insert({ name: "General" } as any).select("id").single();
      if (newCat) categoryId = newCat.id;
    }
  }

  for (const nm of [...matchedNames].sort((a, b) => b.length - a.length)) {
    working = stripNameMention(working, nm);
  }

  // --- Context ---
  let context = "";
  const contextMatch = working.match(/\b(?:context|notes?|details?)\s*[:\-]\s*(.+)$/i);
  if (contextMatch) {
    context = contextMatch[1].trim();
    working = working.slice(0, contextMatch.index).trim();
  }

  // --- Title ---
  let name = explicitTaskName;
  if (!name) {
    name = working
      .trim()
      .replace(/^(?:(?:please\s+)?(?:add|create|make|new|start|set\s+up)\s+)?(?:a\s+|an\s+)?task\s*(?:to\s+|called\s+|named\s+|for\s+)?/i, "")
      .replace(/^remind me to\s+/i, "")
      .replace(/^i (need|have) to\s+/i, "")
      .replace(/\s{2,}/g, " ")
      .trim()
      .replace(/^[,.\-\s]+|[,.\-\s]+$/g, "")
      .replace(/\s+(and|with|by|at|on)[,.\s]*$/i, "")
      .trim();
  }
  if (!name) name = rawText.trim();
  name = name.charAt(0).toUpperCase() + name.slice(1);

  return {
    name,
    categoryId,
    subcategoryId,
    subSubcategoryId,
    priority,
    scheduledDate,
    timeBlock,
    dueHour: dueHour ?? "09",
    dueMinute: dueMinute ?? "00",
    reminderVal,
    context,
  };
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

  // Accepts "create/add/make/start/new [a/an] sub-category X [under/in Y]" —
  // broadened beyond "create" alone since voice phrasing rarely says "create".
  const subcategoryMatch = normalized.match(
    /\b(?:create|add|make|start|new)\s+(?:a\s+|an\s+|new\s+)?sub(?:-| )?category\s+(?:called\s+|named\s+)?(.+?)(?:\s+(?:under|inside|in|for)\s+(?:category\s+)?(.+))?$/i
  );

  if (subcategoryMatch) {
    return {
      type: "subcategory" as const,
      name: titleCaseFallback(subcategoryMatch[1]),
      parentName: subcategoryMatch[2] ? titleCaseFallback(subcategoryMatch[2]) : null,
    };
  }

  const categoryMatch = normalized.match(
    /\b(?:create|add|make|start|new)\s+(?:a\s+|an\s+|new\s+)?(?:category|project|list)\s+(?:called\s+|named\s+|for\s+)?(.+)$/i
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

// Gathers a compact, real snapshot of the user's data (tasks, habits, notes)
// to ground the AI chat's replies — instead of the assistant talking about
// invented numbers with no relationship to what's actually in the database.
async function buildAssistantContext(supabase: ReturnType<typeof createSupabaseServerClient>) {
  const todayStr = new Date().toISOString().split("T")[0];

  const [tasksRes, occRes, habitsRes, habitOccRes, notesRes, catsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, name, priority, archived, category_id")
      .is("deleted_at", null)
      .eq("archived", false),
    supabase
      .from("task_occurrences")
      .select("task_id, date, time_block, completed_at")
      .is("deleted_at", null)
      .gte("date", todayStr)
      .order("date"),
    supabase.from("habits").select("id, name, time_block, days_of_week").is("deleted_at", null),
    supabase
      .from("habit_occurrences")
      .select("habit_id, date, completed_at, skipped_at")
      .is("deleted_at", null)
      .eq("date", todayStr),
    supabase
      .from("notes")
      .select("content, status, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(8) as unknown as Promise<{ data: { content: string; status: string; created_at: string }[] | null }>,
    supabase.from("categories").select("id, name").is("deleted_at", null),
  ]);

  const tasks = tasksRes.data || [];
  const occurrences = occRes.data || [];
  const habits = habitsRes.data || [];
  const habitOccs = habitOccRes.data || [];
  const notes = notesRes.data || [];
  const cats = catsRes.data || [];
  const catNameById = new Map(cats.map((c) => [c.id, c.name]));

  const todaysOccurrences = occurrences.filter((o) => o.date === todayStr);
  const pendingToday = todaysOccurrences.filter((o) => !o.completed_at);
  const overdueOccurrences = occurrences.filter((o) => o.date < todayStr && !o.completed_at);
  const taskById = new Map(tasks.map((t) => [t.id, t]));

  const pendingTodayLines = pendingToday
    .slice(0, 15)
    .map((o) => {
      const task = taskById.get(o.task_id);
      if (!task) return null;
      const cat = catNameById.get(task.category_id) || "Uncategorized";
      return `- "${task.name}" (${task.priority} priority, ${cat}, ${o.time_block} block)`;
    })
    .filter(Boolean)
    .join("\n") || "None";

  const overdueLines = overdueOccurrences
    .slice(0, 10)
    .map((o) => {
      const task = taskById.get(o.task_id);
      return task ? `- "${task.name}" was due ${o.date}` : null;
    })
    .filter(Boolean)
    .join("\n") || "None";

  const habitLines = habits
    .map((h) => {
      const occ = habitOccs.find((o) => o.habit_id === h.id);
      const status = occ?.completed_at ? "done today" : occ?.skipped_at ? "skipped today" : "not done yet today";
      return `- "${h.name}" (${h.time_block} block): ${status}`;
    })
    .join("\n") || "No habits configured yet";

  const noteLines = notes
    .map((n) => `- [${n.status}] ${n.content.slice(0, 140)}`)
    .join("\n") || "No notes";

  return `Today's date: ${todayStr}

PENDING TASKS TODAY (${pendingToday.length} total, showing up to 15):
${pendingTodayLines}

OVERDUE TASKS (${overdueOccurrences.length} total, showing up to 10):
${overdueLines}

HABITS:
${habitLines}

RECENT NOTES (up to 8):
${noteLines}

CATEGORIES: ${cats.map((c) => c.name).join(", ") || "None yet"}`;
}

async function callOpenRouterChat(
  apiKey: string,
  model: string,
  context: string,
  history: Array<{ role: string; content: string }>,
  userMessage: string
) {
  const systemPrompt = `You are Orbit AI, a personal life-operating-system assistant embedded in the user's task/habit/notes app. You have real, live access to their data below — always answer using it, never invent numbers or tasks that aren't listed. Be concise, direct, and conversational (a few sentences, not a report). If asked to do something the app can't yet execute directly through you (like rescheduling a specific task), say so plainly and suggest they do it from the relevant page, rather than pretending to have done it.

CURRENT DATA SNAPSHOT:
${context}`;

  const messages = [
    { role: "system", content: systemPrompt },
    ...history.slice(-10).map((m) => ({
      role: m.role === "ai" ? "assistant" : m.role,
      content: m.content,
    })),
    { role: "user", content: userMessage },
  ];

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.4,
      max_tokens: 500,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter request failed: ${errText}`);
  }

  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content;
  if (!reply) throw new Error("OpenRouter returned no reply");
  return reply as string;
}

export async function processAIChatMessage(userMessage: string, history: Array<{ role: string; content: string }>) {
  const supabase = createSupabaseServerClient();
  const { data: settings } = await supabase.from("settings").select("*").maybeSingle();

  const lower = userMessage.toLowerCase();
  const categoryIntent = parseCategoryCreationIntent(userMessage);

  // Structural/destructive commands are handled deterministically (no LLM
  // needed, and we don't want an LLM improvising a database mutation).
  // Everything else is answered by a real LLM call grounded in live data below.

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

  // Case 3: Task Creation command ("make a task in personal named hello Rishant")
  const isTaskCreateIntent =
    /^(?:please\s+)?(?:make|create|add|new|schedule|set\s+up)\s+(?:a\s+|an\s+)?(?:task|reminder|todo)\b/i.test(lower) ||
    /\b(?:make|create|add|schedule)\s+(?:a\s+|an\s+)?(?:task|reminder|todo)\s+(?:in|under|to|for|named|called)\b/i.test(lower) ||
    /^(?:make|create|add)\s+(?:a\s+)?(?:task|reminder|todo)[:\s]/i.test(lower) ||
    /\bremind\s+me\s+to\b/i.test(lower);

  if (isTaskCreateIntent) {
    const draft = await parseTaskDraftFromText(userMessage);
    let categoryName = "General";
    if (draft.categoryId) {
      const { data: cat } = await supabase.from("categories").select("name").eq("id", draft.categoryId).maybeSingle();
      if (cat?.name) categoryName = cat.name;
    }

    const reminderDesc = draft.reminderVal === "none" ? "No reminder" : draft.reminderVal === "default" ? "Default reminder" : `${draft.reminderVal} min before`;

    return {
      reply: `I prepared the task "${draft.name}" for category "${categoryName}" (${draft.priority} priority, ${reminderDesc}). Please confirm execution below to add it to your system.`,
      executionPlan: [
        {
          id: "step-1",
          tier: "safe",
          actionName: "create_task",
          description: `Create task "${draft.name}" in category "${categoryName}" (${draft.priority} priority, ${draft.timeBlock} block, ${reminderDesc}).`,
          payload: {
            name: draft.name,
            categoryId: draft.categoryId,
            subcategoryId: draft.subcategoryId,
            subSubcategoryId: draft.subSubcategoryId,
            priority: draft.priority,
            scheduledDate: draft.scheduledDate,
            timeBlock: draft.timeBlock,
            reminderVal: draft.reminderVal,
          },
        },
      ] as ExecutionStep[],
    };
  }

  // Case 4+: General conversation, questions about tasks/habits/notes, and
  // reschedule/status requests we don't yet execute directly — all answered
  // by a real LLM call grounded in the user's actual current data.
  const context = await buildAssistantContext(supabase);
  const apiKey = settings?.openrouter_api_key;
  const model = settings?.openrouter_model_id || "nvidia/nemotron-3-ultra-550b-a55b:free";

  if (!apiKey) {
    return {
      reply:
        "I can see your real task, habit, and note data, but I need an OpenRouter API key to have a full conversation about it — add one in Settings > Integrations. Here's what I can see right now:\n\n" +
        context,
      executionPlan: null,
    };
  }

  try {
    const reply = await callOpenRouterChat(apiKey, model, context, history, userMessage);
    return { reply, executionPlan: null };
  } catch (err) {
    return {
      reply: `I hit an error talking to the AI model (${err instanceof Error ? err.message : "unknown error"}). Your data is fine — this is just a connectivity issue with OpenRouter. Try again in a moment, or check your API key in Settings > Integrations.`,
      executionPlan: null,
    };
  }
}

// Execute confirmed Execution Plan steps
export async function executePlanSteps(steps: ExecutionStep[]) {
  const supabase = createSupabaseServerClient();

  for (const step of steps) {
    let entityId: string | undefined;

    if (step.actionName === "create_task") {
      const p = step.payload;
      const name = typeof p.name === "string" ? p.name.trim() : "New Task";
      let categoryId = typeof p.categoryId === "string" ? p.categoryId : "";
      if (!categoryId) {
        const { data: cats } = await supabase.from("categories").select("id").is("deleted_at", null).limit(1);
        categoryId = cats?.[0]?.id || "";
      }
      if (!categoryId) {
        const { data: newCat } = await supabase.from("categories").insert({ name: "General" } as any).select("id").single();
        if (newCat) categoryId = newCat.id;
      }

      const { data: newTask, error } = await supabase
        .from("tasks")
        .insert({
          name,
          category_id: categoryId,
          subcategory_id: p.subcategoryId || null,
          sub_subcategory_id: p.subSubcategoryId || null,
          priority: p.priority || "low",
          created_by: "ai_chat",
        } as any)
        .select()
        .single();

      if (error || !newTask) throw new Error(error?.message || "Failed to create task via AI plan.");
      entityId = newTask.id;

      let reminderOffsets: number[] | null = null;
      if (p.reminderVal && p.reminderVal !== "none" && p.reminderVal !== "default") {
        const parsedOffset = parseInt(String(p.reminderVal), 10);
        if (!isNaN(parsedOffset)) reminderOffsets = [parsedOffset];
      } else if (p.priority === "high") {
        reminderOffsets = [10];
      }

      await supabase.from("task_occurrences").insert({
        task_id: newTask.id,
        date: p.scheduledDate || new Date().toISOString().split("T")[0],
        time_block: p.timeBlock || "morning",
        reminder_offsets: reminderOffsets,
      } as any);
    }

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
          .select("id, name, color")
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
          .select("id, name, color, category_id")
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
