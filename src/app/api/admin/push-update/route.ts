import { NextResponse } from "next/server";
import webpush from "web-push";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerVapidKeys } from "@/app/(app)/settings/notifications-actions";

export async function POST(request: Request) {
  try {
    const { version, message } = await request.json();

    const vapidKeys = await getServerVapidKeys();
    if (!vapidKeys || !vapidKeys.publicKey || !vapidKeys.privateKey) {
      return NextResponse.json({ error: "VAPID keys not configured" }, { status: 500 });
    }

    webpush.setVapidDetails(
      "mailto:admin@orbit.local",
      vapidKeys.publicKey,
      vapidKeys.privateKey
    );

    const supabase = createSupabaseServerClient();
    const { data: subscriptions } = await supabase.from("notification_subscriptions").select("*");

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({ message: "No active subscriptions found." });
    }

    const payload = JSON.stringify({
      title: "Orbit Update Shipped! 🚀",
      body: message || `Version ${version} has just been deployed. Open Orbit to check it out!`,
      icon: "/icon.png"
    });

    const results = await Promise.all(
      subscriptions.map((sub: any) => {
        let endpoint = sub.endpoint;
        let keys = { p256dh: sub.p256dh, auth: sub.auth };
        return webpush.sendNotification(
          { endpoint, keys },
          payload
        ).catch(e => {
          console.error("Push error:", e);
          return null;
        });
      })
    );

    return NextResponse.json({ success: true, count: results.filter(Boolean).length });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
