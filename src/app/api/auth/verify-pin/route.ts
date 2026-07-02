import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import {
  SESSION_COOKIE_NAME,
  computeLockoutMs,
  createSessionToken,
} from "@/lib/auth/pin";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const pin = body?.pin;

  if (typeof pin !== "string") {
    return NextResponse.json({ error: "PIN is required." }, { status: 400 });
  }

  const supabase = createSupabaseServerClient();
  const { data: settings, error: fetchError } = await supabase
    .from("settings")
    .select("pin_hash, pin_enabled, failed_pin_attempts, pin_locked_until")
    .single();

  if (fetchError || !settings) {
    return NextResponse.json({ error: "Settings row not found." }, { status: 500 });
  }

  if (!settings.pin_hash || !settings.pin_enabled) {
    return NextResponse.json({ error: "No PIN configured yet." }, { status: 409 });
  }

  if (settings.pin_locked_until && new Date(settings.pin_locked_until) > new Date()) {
    return NextResponse.json(
      {
        error: "Too many failed attempts. Try again later.",
        lockedUntil: settings.pin_locked_until,
      },
      { status: 429 }
    );
  }

  const matches = await bcrypt.compare(pin, settings.pin_hash);

  if (!matches) {
    const failedAttempts = settings.failed_pin_attempts + 1;
    const lockoutMs = computeLockoutMs(failedAttempts);
    const lockedUntil = lockoutMs ? new Date(Date.now() + lockoutMs).toISOString() : null;

    await supabase
      .from("settings")
      .update({ failed_pin_attempts: failedAttempts, pin_locked_until: lockedUntil })
      .eq("id", true);

    await recordEvent(supabase, {
      actor: "user",
      action: lockedUntil ? "auth.locked" : "auth.failed_attempt",
      summary: lockedUntil
        ? `PIN locked after ${failedAttempts} failed attempts`
        : "Incorrect PIN entered",
      metadata: { failed_attempts: failedAttempts },
    });

    if (lockedUntil) {
      return NextResponse.json(
        { error: "Too many failed attempts. Try again later.", lockedUntil },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { error: "Incorrect PIN.", attemptsRemaining: Math.max(0, 5 - failedAttempts) },
      { status: 401 }
    );
  }

  await supabase
    .from("settings")
    .update({ failed_pin_attempts: 0, pin_locked_until: null })
    .eq("id", true);

  await recordEvent(supabase, {
    actor: "user",
    action: "auth.unlocked",
    summary: "App unlocked",
  });

  const token = createSessionToken(Date.now() + SESSION_TTL_MS);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  return response;
}
