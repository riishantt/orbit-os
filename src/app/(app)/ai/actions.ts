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
  revalidatePath("/calendar");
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
  revalidatePath("/calendar");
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
  revalidatePath("/calendar");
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
  
  const tree = await getCategoryTree();
  const today = new Date();
  
  // Try to use AI if API key is set
  const apiKey = settingsRow?.openrouter_api_key;
  if (apiKey) {
    const model = settingsRow?.openrouter_model_id || "nvidia/nemotron-3-ultra-550b-a55b:free";
    const systemPrompt = `You are a voice-to-task parsing assistant. Your job is to extract task details precisely from a noisy voice transcript.

Current Date: ${today.toISOString().split("T")[0]}
Available Categories: ${JSON.stringify(tree.map(c => ({id: c.id, name: c.name})))}

Rules for extracting fields from transcript:
1. "name": The core actionable task name ONLY (strip out words related to time, category, priority, or reminders).
2. "categoryId": Find the best matching category ID from the list. If none matches well, leave blank.
3. "priority": "low", "medium", or "high".
4. "reminderVal": "none", "default", or minutes as string (e.g., "10", "30", "60").
5. "dueHour": (00-23) and "dueMinute" (00-59) as strings if a specific time is mentioned.
6. "timeBlock": "morning", "afternoon", "evening", or "night".
7. "scheduledDate": YYYY-MM-DD. Default to today if not specified.
8. "context": Any extra notes, instructions, or things that aren't the task name.

Return ONLY a valid JSON object with the above keys. No markdown or explanation.`;
    
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Transcript: "${rawText}"` }
          ]
        })
      });
      const data = await res.json();
      const reply = data?.choices?.[0]?.message?.content;
      if (reply) {
        const parsed = JSON.parse(reply.replace(/```json/g, '').replace(/```/g, '').trim());
        return {
          name: parsed.name || rawText.trim(),
          categoryId: parsed.categoryId || "",
          subcategoryId: parsed.subcategoryId || "",
          subSubcategoryId: parsed.subSubcategoryId || "",
          priority: parsed.priority || "low",
          scheduledDate: parsed.scheduledDate || today.toISOString().split("T")[0],
          timeBlock: parsed.timeBlock || "morning",
          dueHour: parsed.dueHour || "09",
          dueMinute: parsed.dueMinute || "00",
          reminderVal: parsed.reminderVal || "default",
          context: parsed.context || ""
        };
      }
    } catch(e) {
      console.error("AI parse failed, falling back to basic extraction", e);
    }
  }

  // Fallback if AI fails or no key
  let categoryId = "";
  if (tree.length > 0) categoryId = tree[0].id;
  return {
    name: rawText.trim(),
    categoryId,
    subcategoryId: "",
    subSubcategoryId: "",
    priority: "low" as const,
    scheduledDate: today.toISOString().split("T")[0],
    timeBlock: "morning" as const,
    dueHour: "09",
    dueMinute: "00",
    reminderVal: "default",
    context: "",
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

  const catsRes2 = await getCategoryTree();
  const catTreeLines = catsRes2.map(c => 
    `- ${c.name} (Subcategories: ${c.subcategories.map((s:any) => s.name).join(', ') || 'None'})`
  ).join('\n') || "None yet";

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

CATEGORIES AND SUBCATEGORIES:
${catTreeLines}`;
}


async function callOpenRouterChat(
  apiKey: string,
  model: string,
  context: string,
  history: Array<{ role: string; content: string }>,
  userMessage: string
) {
  const systemPrompt = `You are Orbit AI, a personal life-operating-system assistant. You have real, live access to their data below.
CURRENT DATA SNAPSHOT:
${context}

You have tools to manage the database (categories, tasks). 
Use them when the user asks to create, delete, list, or schedule items.
If the user asks a query about the database, answer it based on the CURRENT DATA SNAPSHOT or use tools if necessary.`;

  const tools = [
    {
      type: "function",
      function: {
        name: "manage_category",
        description: "Create or delete a category, subcategory, or sub-subcategory.",
        parameters: {
          type: "object",
          properties: {
            action: { type: "string", enum: ["create", "delete"] },
            level: { type: "string", enum: ["category", "subcategory", "sub-subcategory"] },
            name: { type: "string" },
            parentName: { type: "string", description: "Parent name if creating a subcategory" }
          },
          required: ["action", "level", "name"]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "schedule_task",
        description: "Create and schedule a task.",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string" },
            categoryName: { type: "string" },
            priority: { type: "string", enum: ["low", "medium", "high"] },
            scheduledDate: { type: "string", description: "YYYY-MM-DD" },
            timeBlock: { type: "string", enum: ["morning", "afternoon", "evening", "night"] },
            dueHour: { type: "string" },
            dueMinute: { type: "string" },
            reminderVal: { type: "string" },
            context: { type: "string" }
          },
          required: ["name"]
        }
      }
    }
  ];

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
      tools,
      temperature: 0.4,
      max_tokens: 1000,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter request failed: ${errText}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message;
}



export async function processAIChatMessage(userMessage: string, history: Array<{ role: string; content: string }>) {
  const supabase = createSupabaseServerClient();
  const { data: settings } = await supabase.from("settings").select("*").maybeSingle();

  const context = await buildAssistantContext(supabase);
  const apiKey = settings?.openrouter_api_key;
  const model = settings?.openrouter_model_id || "nvidia/nemotron-3-ultra-550b-a55b:free";

  if (!apiKey) {
    return {
      reply: "I need an OpenRouter API key to have a full conversation about your data.",
      executionPlan: null,
    };
  }

  try {
    const message = await callOpenRouterChat(apiKey, model, context, history, userMessage);
    
    if (message.tool_calls && message.tool_calls.length > 0) {
      const steps: ExecutionStep[] = [];
      let stepId = 1;
      let replyText = "I have prepared the following actions for you to confirm:";
      
      for (const call of message.tool_calls) {
        if (call.function.name === "manage_category") {
          const args = JSON.parse(call.function.arguments);
          if (args.action === "create") {
            steps.push({
              id: `step-${stepId++}`,
              tier: "structural",
              actionName: args.level === "category" ? "create_category" : "create_subcategory",
              description: `Create ${args.level} "${args.name}".`,
              payload: { name: args.name, parentName: args.parentName },
            });
          } else if (args.action === "delete") {
            steps.push({
              id: `step-${stepId++}`,
              tier: "destructive",
              actionName: "delete_category",
              description: `Delete ${args.level} "${args.name}".`,
              payload: { name: args.name, requiresCategorySelection: true },
            });
          }
        } else if (call.function.name === "schedule_task") {
          const args = JSON.parse(call.function.arguments);
          let categoryId = "";
          if (args.categoryName) {
            const cat = await findCategoryByName(supabase, args.categoryName);
            if (cat) categoryId = cat.id;
          }
          steps.push({
            id: `step-${stepId++}`,
            tier: "safe",
            actionName: "create_task",
            description: `Create task "${args.name}".`,
            payload: {
              name: args.name,
              categoryId: categoryId,
              priority: args.priority || "low",
              scheduledDate: args.scheduledDate,
              timeBlock: args.timeBlock || "morning",
              reminderVal: args.reminderVal,
            },
          });
        }
      }
      
      return { reply: message.content || replyText, executionPlan: steps };
    }
    
    return { reply: message.content || "Done.", executionPlan: null };
  } catch (err) {
    return {
      reply: `I hit an error talking to the AI model. ${err}`,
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

    if (step.actionName === "delete_category") {
      const name = typeof step.payload.name === "string" ? cleanName(step.payload.name) : "";
      if (!name) throw new Error("Category name is required to delete.");
      
      const existing = await findCategoryByName(supabase, name);
      if (existing) {
        await softDeleteEntity(supabase, { table: "categories", id: existing.id, nameSnapshot: existing.name, deletedBy: "ai" });
        entityId = existing.id;
      } else {
        // Might be a subcategory? Let's check subcategories
        const { data: existingSub } = await supabase.from("subcategories").select("id, name").is("deleted_at", null).ilike("name", name).limit(1).maybeSingle();
        if (existingSub) {
           await softDeleteEntity(supabase, { table: "subcategories", id: existingSub.id, nameSnapshot: existingSub.name, deletedBy: "ai" });
           entityId = existingSub.id;
        } else {
           const { data: existingSubSub } = await supabase.from("sub_subcategories").select("id, name").is("deleted_at", null).ilike("name", name).limit(1).maybeSingle();
           if (existingSubSub) {
             await softDeleteEntity(supabase, { table: "sub_subcategories", id: existingSubSub.id, nameSnapshot: existingSubSub.name, deletedBy: "ai" });
             entityId = existingSubSub.id;
           }
        }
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
  revalidatePath("/calendar");
  return { success: true };
}
