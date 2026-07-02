"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";

export async function getNotificationSubscriptions() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notification_subscriptions")
    .select("*")
    .is("deleted_at", null);

  return error || !data ? [] : data;
}

export async function subscribeToPushNotifications(subscription: any, deviceName?: string) {
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase
    .from("notification_subscriptions")
    .insert({
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      device_name: deviceName || "Web Browser / PWA",
    } as any)
    .select()
    .single();

  if (error) return { success: false, error: error.message };

  await recordEvent(supabase, {
    actor: "user",
    action: "notifications.push_subscribed",
    summary: `Registered push notification device: ${deviceName || "Web Browser"}`,
    entityType: "notification_subscriptions",
    entityId: data?.id,
  });

  revalidatePath("/settings");
  return { success: true, subscription: data };
}

export async function unsubscribeFromPushNotifications(endpoint: string) {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase
    .from("notification_subscriptions")
    .delete()
    .eq("endpoint", endpoint);

  if (error) return { success: false, error: error.message };

  await recordEvent(supabase, {
    actor: "user",
    action: "notifications.push_unsubscribed",
    summary: "Removed device push notification subscription",
    entityType: "notification_subscriptions",
  });

  revalidatePath("/settings");
  return { success: true };
}

export async function updateNotificationSettings(settings: {
  defaultReminderOffset?: number[];
  quietHoursStart?: string;
  quietHoursEnd?: string;
  notificationPriorityDefault?: string;
}) {
  const supabase = createSupabaseServerClient();

  // Store inside settings table
  for (const [key, val] of Object.entries(settings)) {
    if (val !== undefined) {
      await supabase
        .from("settings")
        .upsert({ key, value: JSON.stringify(val) } as any);
    }
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "settings.notifications_updated",
    summary: "Updated push reminder scheduling & quiet hours preferences",
    entityType: "settings",
  });

  revalidatePath("/settings");
  return { success: true };
}
