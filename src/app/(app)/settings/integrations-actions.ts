"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";

export interface SystemStats {
  taskCount: number;
  habitCount: number;
  taskOccurrenceCount: number;
  habitOccurrenceCount: number;
  eventCount: number;
  aiMessagesToday: number;
  voiceCommandsToday: number;
}

export async function getIntegrationsData() {
  const supabase = createSupabaseServerClient();

  // Fetch settings
  const { data: settings } = await supabase.from("settings").select("*").maybeSingle();

  // Fetch row counts for storage breakdown
  const [tasksRes, habitsRes, taskOccRes, habitOccRes, eventsRes] = await Promise.all([
    supabase.from("tasks").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase.from("habits").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase.from("task_occurrences").select("id", { count: "exact", head: true }),
    supabase.from("habit_occurrences").select("id", { count: "exact", head: true }),
    supabase.from("events").select("id", { count: "exact", head: true }),
  ]);

  // Fetch today's AI events
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const isoStart = startOfDay.toISOString();

  const { count: aiCount } = await supabase
    .from("events")
    .select("id", { count: "exact", head: true })
    .gte("created_at", isoStart)
    .ilike("action", "%ai%");

  const { count: voiceCount } = await supabase
    .from("events")
    .select("id", { count: "exact", head: true })
    .gte("created_at", isoStart)
    .ilike("action", "%voice%");

  // Fetch recent error events
  const { data: recentErrors } = await supabase
    .from("events")
    .select("*")
    .or("action.ilike.%error%,action.ilike.%failed%,summary.ilike.%error%")
    .order("created_at", { ascending: false })
    .limit(10);

  return {
    settings: settings || {},
    stats: {
      taskCount: tasksRes.count || 0,
      habitCount: habitsRes.count || 0,
      taskOccurrenceCount: taskOccRes.count || 0,
      habitOccurrenceCount: habitOccRes.count || 0,
      eventCount: eventsRes.count || 0,
      aiMessagesToday: aiCount || 0,
      voiceCommandsToday: voiceCount || 0,
    },
    recentErrors: recentErrors || [],
  };
}

export async function testDatabaseConnection() {
  const start = performance.now();
  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from("settings").select("id").limit(1);
  const latency = Math.round(performance.now() - start);

  if (error) {
    return { success: false, latency, message: error.message };
  }
  return { success: true, latency, message: "Connected to Supabase Postgres" };
}

export async function testOpenRouterConnection(apiKey?: string | null) {
  const start = performance.now();
  if (!apiKey) {
    return { success: false, latency: 0, message: "No OpenRouter API key configured" };
  }

  try {
    const res = await fetch("https://openrouter.ai/api/v1/auth/key", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
    const latency = Math.round(performance.now() - start);

    if (res.ok) {
      const data = await res.json();
      return { success: true, latency, message: `Key verified (Limit: ${data?.data?.limit !== null ? `$${data?.data?.limit}` : "Unlimited"})` };
    } else {
      return { success: false, latency, message: `API Error: ${res.statusText}` };
    }
  } catch (err: any) {
    const latency = Math.round(performance.now() - start);
    return { success: false, latency, message: err?.message || "Connection failed" };
  }
}

export async function testGroqConnection(apiKey?: string | null) {
  const start = performance.now();
  if (!apiKey) {
    return { success: false, latency: 0, message: "No Groq API key configured" };
  }

  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
    const latency = Math.round(performance.now() - start);

    if (res.ok) {
      return { success: true, latency, message: "Connected to Groq Whisper API" };
    } else {
      return { success: false, latency, message: `API Error: ${res.statusText}` };
    }
  } catch (err: any) {
    const latency = Math.round(performance.now() - start);
    return { success: false, latency, message: err?.message || "Connection failed" };
  }
}

export async function toggleDeveloperMode(enabled: boolean) {
  const supabase = createSupabaseServerClient();
  const { data: existing } = await supabase.from("settings").select("id").maybeSingle();

  if (existing) {
    await supabase.from("settings").update({ developer_mode: enabled } as any).eq("id", existing.id);
  } else {
    await supabase.from("settings").insert({ developer_mode: enabled } as any);
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "settings.developer_mode_toggled",
    summary: `Developer mode set to ${enabled ? "ON" : "OFF"}`,
    entityType: "settings",
  });

  revalidatePath("/settings");
}
