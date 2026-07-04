import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { toDateString } from "@/lib/time-blocks";
import { getServerVapidKeys } from "@/app/(app)/settings/notifications-actions";
import webpush from "web-push";

function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return "now";
  if (offsetMinutes === 60) return "1 hour";
  if (offsetMinutes % 60 === 0) {
    const hrs = offsetMinutes / 60;
    return `${hrs} hours`;
  }
  return `${offsetMinutes} minutes`;
}

function getScheduledTimestamp(date: string, timeBlock: string, dueTime: string | null, timeBlockHours: Record<string, number[]>): Date {
  if (dueTime) {
    const [hour = "09", minute = "00"] = dueTime.split(":");
    return new Date(`${date}T${hour.padStart(2, "0")}:${minute.padStart(2, "0")}:00`);
  }

  const blockStartHour = timeBlockHours[timeBlock]?.[0] ?? 9;
  return new Date(`${date}T${String(blockStartHour).padStart(2, "0")}:00:00`);
}

function getFakeLocalNow(now: Date, timeZone: string): Date {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23"
  });
  const parts = formatter.formatToParts(now);
  const getPart = (type: string) => parts.find(p => p.type === type)?.value || "00";
  let hour = getPart("hour");
  if (hour === "24") hour = "00";
  const isoStr = `${getPart("year")}-${getPart("month")}-${getPart("day")}T${hour}:${getPart("minute")}:${getPart("second")}`;
  return new Date(isoStr);
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const vapidKeys = await getServerVapidKeys();
  const vapidPublicKey = vapidKeys?.publicKey;
  const vapidPrivateKey = vapidKeys?.privateKey;

  if (vapidPublicKey && vapidPrivateKey) {
    try {
      webpush.setVapidDetails(
        "mailto:rishant@orbit.app",
        vapidPublicKey,
        vapidPrivateKey
      );
    } catch (e) {
      console.error("Failed to set VAPID details:", e);
    }
  }

  const supabase = createSupabaseServerClient();
  const realNow = new Date();
  const userTimeZone = process.env.USER_TIMEZONE || "Asia/Kolkata";
  const now = getFakeLocalNow(realNow, userTimeZone);
  const today = toDateString(now);

  // Fetch active push subscriptions
  const { data: subs } = await supabase
    .from("notification_subscriptions")
    .select("*");

  if (!subs || subs.length === 0 || !vapidPublicKey || !vapidPrivateKey) {
    return NextResponse.json({
      success: true,
      dispatchedCount: 0,
      message: "No push subscriptions or VAPID keys configured.",
    });
  }

  // Fetch settings for time_block_hours
  const { data: settingsRow } = await supabase
    .from("settings")
    .select("time_block_hours")
    .single();

  const timeBlockHours: Record<string, number[]> = (settingsRow?.time_block_hours as any) || {
    morning: [5, 12],
    afternoon: [12, 17],
    evening: [17, 21],
    night: [21, 5],
  };

  let sentCount = 0;

  // 1. Process Task Occurrences
  const { data: taskOccs } = await supabase
    .from("task_occurrences")
    .select("*, tasks(*)")
    .eq("date", today)
    .is("completed_at", null)
    .is("deleted_at", null);

  if (taskOccs) {
    for (const occ of taskOccs) {
      const offsets = occ.reminder_offsets;
      if (!offsets || !Array.isArray(offsets) || offsets.length === 0) continue;

      const sortedOffsets = [...offsets].sort((a, b) => b - a);
      const sentList = Array.isArray(occ.reminder_sent_at) ? occ.reminder_sent_at : [];

      for (let i = 0; i < sortedOffsets.length; i++) {
        if (i < sentList.length) continue; // Already sent for this index

        const offsetMin = sortedOffsets[i];
        const startTimestamp = getScheduledTimestamp(today, occ.time_block, occ.due_time ?? null, timeBlockHours);
        const reminderTimestamp = new Date(startTimestamp.getTime() - offsetMin * 60 * 1000);

        if (now.getTime() >= reminderTimestamp.getTime()) {
          const task = occ.tasks as any;
          const taskName = task?.name || "Scheduled task";
          const offsetLabel = formatOffsetLabel(offsetMin);
          let body = offsetMin === 0 ? `${taskName} starts now.` : `${taskName} starts in ${offsetLabel}.`;

          const estDuration = task?.estimated_duration || task?.estimated_minutes;
          if (estDuration) {
            body += ` It should take about ${estDuration} ${typeof estDuration === "number" ? "minutes" : ""}`.trim() + ".";
          }

          const isHighPriority = task?.priority === "high";
          const silent = !isHighPriority; // High priority -> sound (silent: false), Medium/Low -> silent: true

          const payload = JSON.stringify({
            title: "Orbit Task Reminder",
            body,
            silent,
            url: "/",
          });

          for (const sub of subs) {
            try {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: {
                    p256dh: sub.p256dh,
                    auth: sub.auth,
                  },
                },
                payload
              );
              sentCount++;
            } catch (err: any) {
              if (err.statusCode === 404 || err.statusCode === 410) {
                await supabase
                  .from("notification_subscriptions")
                  .delete()
                  .eq("endpoint", sub.endpoint);
              }
            }
          }

          // Mark this occurrence's reminder sent
          await supabase
            .from("task_occurrences")
            .update({
              reminder_sent_at: [...sentList, now.toISOString()],
            })
            .eq("id", occ.id);

          break; // Only trigger one offset per run per occurrence
        }
      }
    }
  }

  // 2. Process Habit Occurrences
  const { data: habitOccs } = await supabase
    .from("habit_occurrences")
    .select("*, habits(*)")
    .eq("date", today)
    .is("completed_at", null)
    .is("skipped_at", null)
    .is("deleted_at", null);

  if (habitOccs) {
    for (const hOcc of habitOccs) {
      const offsets = hOcc.reminder_offsets;
      if (!offsets || !Array.isArray(offsets) || offsets.length === 0) continue;

      const sortedOffsets = [...offsets].sort((a, b) => b - a);
      const sentList = Array.isArray(hOcc.reminder_sent_at) ? hOcc.reminder_sent_at : [];

      for (let i = 0; i < sortedOffsets.length; i++) {
        if (i < sentList.length) continue;

        const offsetMin = sortedOffsets[i];
        const habit = hOcc.habits as any;
        const block = habit?.time_block || "morning";
        const blockStartHour = timeBlockHours[block]?.[0] ?? 6;
        const startTimestamp = new Date(`${today}T${String(blockStartHour).padStart(2, "0")}:00:00`);
        const reminderTimestamp = new Date(startTimestamp.getTime() - offsetMin * 60 * 1000);

        if (now.getTime() >= reminderTimestamp.getTime()) {
          const habitName = habit?.name || "Habit";

          // Calculate streak backwards from yesterday
          let streak = 0;
          const { data: pastOccs } = await supabase
            .from("habit_occurrences")
            .select("date, completed_at")
            .eq("habit_id", hOcc.habit_id)
            .lt("date", today)
            .not("completed_at", "is", null)
            .is("deleted_at", null)
            .order("date", { ascending: false });

          if (pastOccs && pastOccs.length > 0) {
            let checkDate = new Date(now.getTime() - 86400000); // yesterday
            for (const p of pastOccs) {
              const expectedDateStr = toDateString(checkDate);
              if (p.date === expectedDateStr) {
                streak++;
                checkDate = new Date(checkDate.getTime() - 86400000);
              } else {
                break;
              }
            }
          }

          let body = `Time for ${habitName}.`;
          if (streak > 0) {
            body = `Time for ${habitName}. Completing it keeps your ${streak}-day streak alive.`;
          }

          const payload = JSON.stringify({
            title: "Orbit Habit Reminder",
            body,
            silent: true, // Habits always silent
            url: "/habits",
          });

          for (const sub of subs) {
            try {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: {
                    p256dh: sub.p256dh,
                    auth: sub.auth,
                  },
                },
                payload
              );
              sentCount++;
            } catch (err: any) {
              if (err.statusCode === 404 || err.statusCode === 410) {
                await supabase
                  .from("notification_subscriptions")
                  .delete()
                  .eq("endpoint", sub.endpoint);
              }
            }
          }

          await supabase
            .from("habit_occurrences")
            .update({
              reminder_sent_at: [...sentList, now.toISOString()],
            })
            .eq("id", hOcc.id);

          break;
        }
      }
    }
  }

  if (sentCount > 0) {
    await recordEvent(supabase, {
      actor: "ai",
      action: "cron.reminders_dispatched",
      summary: `Dispatched ${sentCount} Web Push reminders via VAPID deterministic templates`,
      entityType: "notification_subscriptions",
    });
  }

  return NextResponse.json({
    success: true,
    dispatchedCount: sentCount,
    message: "Reminder dispatch cron job completed.",
  });
}
