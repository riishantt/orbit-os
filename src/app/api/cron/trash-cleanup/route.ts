import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();
  const now = new Date().toISOString();

  // Delete expired rows where purge_at < now()
  const { data: expired, error } = await supabase
    .from("trash_index")
    .delete()
    .lt("purge_at", now)
    .select("id, name_snapshot");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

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
    purgedCount: expired?.length || 0,
    message: "Trash auto-cleanup cron completed successfully (§5.6).",
  });
}
