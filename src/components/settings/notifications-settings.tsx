"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Bell,
  BellRing,
  Moon,
  Clock,
  Smartphone,
  AlertCircle,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  getOrCreateVapidPublicKey,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  updateNotificationSettings,
} from "@/app/(app)/settings/notifications-actions";

interface NotificationsSettingsProps {
  initialSubscriptions: any[];
  initialSettings?: Record<string, any>;
}

const REMINDER_OFFSETS = [
  { value: 0, label: "At scheduled time" },
  { value: 5, label: "5 min before" },
  { value: 10, label: "10 min before (Default)" },
  { value: 15, label: "15 min before" },
  { value: 30, label: "30 min before" },
  { value: 60, label: "1 hour before" },
];

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationsSettings({
  initialSubscriptions,
  initialSettings = {},
}: NotificationsSettingsProps) {
  const [subscriptions, setSubscriptions] = useState<any[]>(initialSubscriptions);
  const [pushEnabled, setPushEnabled] = useState(initialSubscriptions.length > 0);
  const [permState, setPermState] = useState<"not_supported" | "default" | "granted" | "denied">("default");

  const [quietStart, setQuietStart] = useState(() => {
    const q = initialSettings?.quiet_hours;
    if (typeof q === "object" && q !== null) return q.start || "22:30";
    return "22:30";
  });
  const [quietEnd, setQuietEnd] = useState(() => {
    const q = initialSettings?.quiet_hours;
    if (typeof q === "object" && q !== null) return q.end || "06:30";
    return "06:30";
  });
  const [defaultOffset, setDefaultOffset] = useState<number>(() => {
    const v = initialSettings?.default_reminder_offset;
    return typeof v === "number" ? v : 10;
  });
  const [priority, setPriority] = useState(() => {
    const v = initialSettings?.notification_priority_default;
    return typeof v === "string" ? v : "normal";
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
      setPermState("not_supported");
      setPushEnabled(false);
      return;
    }

    const currentPerm = Notification.permission;
    setPermState(currentPerm as any);

    if (currentPerm === "granted") {
      navigator.serviceWorker.ready.then((reg) => {
        reg.pushManager.getSubscription().then((sub) => {
          if (sub) {
            setPushEnabled(true);
          } else {
            setPushEnabled(false);
          }
        }).catch(() => {
          setPushEnabled(false);
        });
      });
    } else {
      setPushEnabled(false);
    }
  }, []);

  const handleTogglePush = async () => {
    if (loading) return;
    setLoading(true);

    try {
      if (!pushEnabled) {
        if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
          toast.error("Web Push is not supported in this browser environment.");
          return;
        }

        const perm = await Notification.requestPermission();
        setPermState(perm as any);

        if (perm === "granted") {
          const vapidResult = await getOrCreateVapidPublicKey();
          if (!vapidResult.success || !vapidResult.publicKey) {
            toast.error(vapidResult.error || "Unable to prepare Web Push keys.");
            return;
          }

          const registration = await navigator.serviceWorker.ready;
          let sub = await registration.pushManager.getSubscription();
          if (!sub) {
            sub = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidResult.publicKey),
            });
          }

          const subJson = sub.toJSON();
          if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
            toast.error("Failed to retrieve push subscription keys.");
            return;
          }

          const res = await subscribeToPushNotifications({
            endpoint: subJson.endpoint,
            keys: {
              p256dh: subJson.keys.p256dh,
              auth: subJson.keys.auth,
            },
          }, "Current Browser (PWA)");

          if (res.success && res.subscription) {
            setSubscriptions((prev) => [
              ...prev.filter((s) => s.endpoint !== subJson.endpoint),
              res.subscription,
            ]);
            setPushEnabled(true);
            toast.success("Web Push Notifications enabled successfully!");
          } else {
            toast.error(res.error || "Failed to save push subscription.");
          }
        } else {
          toast.error("Notification permissions were denied by browser settings.");
        }
      } else {
        if (typeof window !== "undefined" && "serviceWorker" in navigator) {
          const registration = await navigator.serviceWorker.ready;
          const sub = await registration.pushManager.getSubscription();
          if (sub) {
            const endpoint = sub.endpoint;
            await sub.unsubscribe();
            await unsubscribeFromPushNotifications(endpoint);
            setSubscriptions((prev) => prev.filter((s) => s.endpoint !== endpoint));
          } else {
            for (const s of subscriptions) {
              if (s.endpoint) {
                await unsubscribeFromPushNotifications(s.endpoint);
              }
            }
            setSubscriptions([]);
          }
        }
        setPushEnabled(false);
        toast.info("Push notifications disabled on this device.");
      }
    } catch (err: any) {
      toast.error(err?.message || "An error occurred updating push notification state.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateNotificationSettings({
        defaultReminderOffset: defaultOffset,
        quietHoursStart: quietStart,
        quietHoursEnd: quietEnd,
        notificationPriorityDefault: priority,
      });
      toast.success("Notification preferences saved!");
    } finally {
      setLoading(false);
    }
  };

  let statusTitle = "Push Notifications Disabled";
  let statusDesc = "Enable VAPID push alerts to receive reminders directly on your desktop or phone.";

  if (permState === "not_supported") {
    statusTitle = "Not Supported";
    statusDesc = "Web Push is not supported in this browser environment.";
  } else if (permState === "denied") {
    statusTitle = "Blocked by Browser";
    statusDesc = "You have denied push notifications in browser settings. Please allow notifications for this site to enable push alerts.";
  } else if (pushEnabled) {
    statusTitle = "Web Push Active";
    statusDesc = `Enrolled devices: ${subscriptions.length || 1} active endpoint(s)`;
  } else if (permState === "granted") {
    statusTitle = "Needs Subscription";
    statusDesc = "Browser permission granted, but this device is not yet subscribed. Click Enable below.";
  }

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      {/* Header */}
      <div className="border-b pb-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Bell className="size-5 text-primary" />
          <span>Push Notifications & Scheduling (§15)</span>
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Configure time-sensitive Web Push alerts. Orbit never sends AI summary spam — notifications are strictly for reminders.
        </p>
      </div>

      {/* Push Status Banner */}
      <div className="p-5 rounded-2xl border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={cn(
              "size-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors",
              pushEnabled ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
            )}
          >
            {pushEnabled ? <BellRing className="size-5" /> : <Bell className="size-5" />}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-base font-bold text-foreground">
              {statusTitle}
            </span>
            <span className="text-xs text-muted-foreground">
              {statusDesc}
            </span>
          </div>
        </div>

        <Button
          onClick={handleTogglePush}
          disabled={loading || permState === "not_supported" || permState === "denied"}
          variant={pushEnabled ? "outline" : "default"}
          className="rounded-xl font-semibold shrink-0 gap-2 text-xs h-10"
        >
          <span>{pushEnabled ? "Disable Push Alerts" : "Enable Web Push Alerts"}</span>
        </Button>
      </div>

      {/* iOS PWA Requirement Note (§15 Constraint) */}
      <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 flex items-start gap-3 text-xs text-muted-foreground">
        <Smartphone className="size-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1">
          <span className="font-semibold text-foreground">Important Note for iPhone & iPad Users (§15 Constraint)</span>
          <span>
            Apple iOS requires web applications to be added to your Home Screen (as a Progressive Web App) before Web Push notifications can be received. Tap Share → &quot;Add to Home Screen&quot; in Brave or Safari.
          </span>
        </div>
      </div>

      {/* Scheduling Preferences Form */}
      <form onSubmit={handleSaveSettings} className="flex flex-col gap-6 border rounded-2xl p-6 bg-card">
        <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground border-b pb-3">
          <Clock className="size-4 text-primary" />
          <span>Reminder Delivery Rules</span>
        </h4>

        {/* Default Reminder Offset */}
        <Field>
          <FieldLabel>Default Reminder Timing</FieldLabel>
          <Select
            value={defaultOffset.toString()}
            onValueChange={(val) => val && setDefaultOffset(parseInt(val))}
          >
            <SelectTrigger className="max-w-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REMINDER_OFFSETS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value.toString()}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground mt-1">
            Tasks and habits will fire a web push reminder at this interval before their scheduled time block unless overridden.
          </p>
        </Field>

        {/* Quiet Hours (§15) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <Field>
            <FieldLabel className="flex items-center gap-1.5">
              <Moon className="size-4 text-primary" />
              <span>Quiet Hours Start</span>
            </FieldLabel>
            <Input
              type="time"
              value={quietStart}
              onChange={(e) => setQuietStart(e.target.value)}
              className="max-w-[160px]"
            />
          </Field>

          <Field>
            <FieldLabel className="flex items-center gap-1.5">
              <Moon className="size-4 text-muted-foreground" />
              <span>Quiet Hours End</span>
            </FieldLabel>
            <Input
              type="time"
              value={quietEnd}
              onChange={(e) => setQuietEnd(e.target.value)}
              className="max-w-[160px]"
            />
          </Field>
        </div>
        <p className="text-[11px] text-muted-foreground -mt-3">
          Non-critical notifications are suppressed between {quietStart} and {quietEnd}. High-priority deadlines due within 24 hours bypass quiet hours.
        </p>

        {/* Default Priority */}
        <Field>
          <FieldLabel>Default Alert Level</FieldLabel>
          <div className="grid grid-cols-3 gap-2 max-w-md pt-1">
            {[
              { id: "normal", label: "Normal", icon: Volume2 },
              { id: "silent", label: "Silent", icon: VolumeX },
              { id: "high", label: "High Priority", icon: AlertCircle },
            ].map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPriority(p.id)}
                  className={cn(
                    "p-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-all",
                    priority === p.id
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "bg-background hover:bg-muted"
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
        </Field>

        <div className="pt-4 border-t flex justify-end">
          <Button type="submit" disabled={loading} className="font-semibold px-6 rounded-xl">
            {loading ? "Saving..." : "Save Notification Preferences"}
          </Button>
        </div>
      </form>
    </div>
  );
}
