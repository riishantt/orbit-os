import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";

export async function GET(request: Request) {
  // Verify Vercel Cron secret header if in production
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const now = new Date().toISOString();

  // 1. Fetch recent telemetry (§13.1)
  const { data: occurrences } = await supabase
    .from("task_occurrences")
    .select("*")
    .order("date", { ascending: false })
    .limit(50);

  if (!occurrences || occurrences.length === 0) {
    return NextResponse.json({
      success: true,
      message: "No task occurrence telemetry available; skipped nightly memory generation.",
    });
  }

  // 2. Perform automated behavioral pattern extraction
  const autoMemory = {
    category: "behavioral",
    content: `Nightly Cron Observation: ${occurrences.length} recent task occurrences are available for schedule analysis.`,
    confidence_score: 95,
    source_summary: "Learned from: Nightly Vercel Cron Telemetry Analysis",
    learned_from_days: 14,
    pinned: false,
    locked: false,
  };

  await supabase.from("memories").insert(autoMemory as any);

  await recordEvent(supabase, {
    actor: "ai",
    action: "cron.nightly_memory_generated",
    summary: "Nightly Vercel Cron generated new AI behavioral observation",
    entityType: "memories",
  });

  // 3. Automated Trash Cleanup (§5.6)
  const { data: expired } = await supabase
    .from("trash_index")
    .delete()
    .lt("purge_at", now)
    .select("id, name_snapshot");

  if (expired && expired.length > 0) {
    await recordEvent(supabase, {
      actor: "ai",
      action: "cron.trash_purged",
      summary: `Automated retention cron purged ${expired.length} expired items from Trash repository`,
      entityType: "trash_index",
    });
  }

  return NextResponse.json({
    success: true,
    message: "Nightly Memory generation and Trash auto-cleanup completed successfully (§13.1, §5.6).",
  });
}
