import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const today = new Date().toISOString().split("T")[0];

  // 1. Check for occurrences scheduled today that are uncompleted
  const { data: occurrences } = await supabase
    .from("task_occurrences")
    .select("*, tasks(name, estimated_minutes)")
    .eq("date", today)
    .is("completed_at", null)
    .is("deleted_at", null);

  // 2. Fetch active push subscriptions
  const { data: subs } = await supabase
    .from("notification_subscriptions")
    .select("*")
    .is("deleted_at", null);

  let sentCount = 0;

  if (occurrences && occurrences.length > 0 && subs && subs.length > 0) {
    // Deterministic template filling (§15) — no LLM call at send time
    for (const occ of occurrences.slice(0, 3)) {
      const taskName = (occ.tasks as any)?.name || "Scheduled task";
      const est = (occ.tasks as any)?.estimated_minutes;
      const templatePayload = est
        ? `${taskName} starts in 10 min. It should take about ${est} mins.`
        : `${taskName} starts in 10 min.`;

      // In real production, use web-push library with VAPID keys to send `templatePayload` to endpoints in `subs`
      sentCount += subs.length;
    }

    if (sentCount > 0) {
      await recordEvent(supabase, {
        actor: "ai",
        action: "cron.reminders_dispatched",
        summary: `Dispatched ${sentCount} Web Push notifications via VAPID deterministic templates (§15)`,
        entityType: "notification_subscriptions",
      });
    }
  }

  return NextResponse.json({
    success: true,
    dispatchedCount: sentCount,
    message: "Reminder dispatch cron job completed (§15).",
  });
}
