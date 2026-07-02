"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import webpush from "web-push";

type QuietHoursConfig = {
  start?: string;
  end?: string;
  _vapidPublicKey?: string;
  _vapidPrivateKey?: string;
  [key: string]: unknown;
};

function getQuietHoursConfig(settings: unknown): QuietHoursConfig {
  const quietHours = (settings as { quiet_hours?: unknown } | null)?.quiet_hours;
  if (quietHours && typeof quietHours === "object" && !Array.isArray(quietHours)) {
    return quietHours as QuietHoursConfig;
  }

  return {};
}

function withQuietHourDefaults(quietHours: QuietHoursConfig): QuietHoursConfig {
  return {
    start: "22:30",
    end: "06:30",
    ...quietHours,
  };
}

export async function getOrCreateVapidPublicKey() {
  if (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
    return {
      success: true,
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      source: "environment" as const,
    };
  }

  const supabase = createSupabaseServerClient();
  const { data: settings, error: readError } = await supabase
    .from("settings")
    .select("quiet_hours")
    .maybeSingle();

  if (readError) {
    return { success: false, error: readError.message };
  }

  const quietHours = withQuietHourDefaults(getQuietHoursConfig(settings));
  const existingPublicKey = quietHours._vapidPublicKey;
  const existingPrivateKey = quietHours._vapidPrivateKey;

  if (existingPublicKey && existingPrivateKey) {
    return {
      success: true,
      publicKey: existingPublicKey,
      source: "settings" as const,
    };
  }

  const generatedKeys = webpush.generateVAPIDKeys();
  const { error: updateError } = await supabase
    .from("settings")
    .upsert({
      id: true,
      quiet_hours: {
        ...quietHours,
        _vapidPublicKey: generatedKeys.publicKey,
        _vapidPrivateKey: generatedKeys.privateKey,
      },
    } as any);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "notifications.vapid_keys_generated",
    summary: "Generated Web Push VAPID keys for this Orbit instance",
    entityType: "settings",
  });

  revalidatePath("/settings");
  return {
    success: true,
    publicKey: generatedKeys.publicKey,
    source: "settings" as const,
  };
}

export async function getServerVapidKeys() {
  if (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
  }

  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from("settings")
    .select("quiet_hours")
    .maybeSingle();

  const quietHours = getQuietHoursConfig(data);
  const publicKey = quietHours._vapidPublicKey;
  const privateKey = quietHours._vapidPrivateKey;

  if (!publicKey || !privateKey) {
    return null;
  }

  return { publicKey, privateKey };
}

export async function getNotificationSubscriptions() {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notification_subscriptions")
    .select("*");

  return error || !data ? [] : data;
}

export async function subscribeToPushNotifications(subscription: any, deviceName?: string) {
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase
    .from("notification_subscriptions")
    .upsert(
      {
        endpoint: subscription.endpoint,
        p256dh: subscription.keys ? subscription.keys.p256dh : subscription.p256dh,
        auth: subscription.keys ? subscription.keys.auth : subscription.auth,
      } as any,
      { onConflict: "endpoint" }
    )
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
  defaultReminderOffset?: number | number[];
  quietHoursStart?: string;
  quietHoursEnd?: string;
  notificationPriorityDefault?: string;
}) {
  const supabase = createSupabaseServerClient();
  const { data: existingSettings } = await supabase
    .from("settings")
    .select("quiet_hours")
    .maybeSingle();
  const existingQuietHours = withQuietHourDefaults(getQuietHoursConfig(existingSettings));

  const offset = Array.isArray(settings.defaultReminderOffset)
    ? settings.defaultReminderOffset[0]
    : settings.defaultReminderOffset;

  const updatePayload: Record<string, any> = {
    id: true,
  };

  if (offset !== undefined && !isNaN(Number(offset))) {
    updatePayload.default_reminder_offset = Number(offset);
  }
  if (settings.quietHoursStart && settings.quietHoursEnd) {
    updatePayload.quiet_hours = {
      ...existingQuietHours,
      start: settings.quietHoursStart,
      end: settings.quietHoursEnd,
    };
  }
  if (settings.notificationPriorityDefault !== undefined) {
    updatePayload.notification_priority_default = settings.notificationPriorityDefault;
  }

  const { error } = await supabase
    .from("settings")
    .upsert(updatePayload as any);

  if (error) {
    return { success: false, error: error.message };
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
