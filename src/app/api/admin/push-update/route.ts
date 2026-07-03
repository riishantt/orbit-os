import { NextResponse } from "next/server";
import webpush from "web-push";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { version, message } = await request.json();

    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
      return NextResponse.json({ error: "VAPID keys not configured" }, { status: 500 });
    }

    webpush.setVapidDetails(
      "mailto:admin@orbit.local",
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );

    const supabase = createSupabaseServerClient();
    const { data: subscriptions } = await supabase.from("push_subscriptions").select("*");

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({ message: "No active subscriptions found." });
    }

    const payload = JSON.stringify({
      title: "Orbit Update Shipped! 🚀",
      body: message || `Version ${version} has just been deployed. Open Orbit to check it out!`,
      icon: "/icon.png"
    });

    const results = await Promise.all(
      subscriptions.map((sub: any) => 
        webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          payload
        ).catch(e => {
          console.error("Push error:", e);
          return null;
        })
      )
    );

    return NextResponse.json({ success: true, count: results.filter(Boolean).length });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
