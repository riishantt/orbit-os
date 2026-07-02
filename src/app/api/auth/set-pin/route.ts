import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  isValidPinFormat,
} from "@/lib/auth/pin";

const BCRYPT_ROUNDS = 12;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12h ceiling; auto-lock tightens this later

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const newPin = body?.newPin;
  const currentPin = body?.currentPin;

  if (typeof newPin !== "string" || !isValidPinFormat(newPin)) {
    return NextResponse.json(
      { error: "PIN must be at least 4 characters long." },
      { status: 400 }
    );
  }

  const supabase = createSupabaseServerClient();
  const { data: settings, error: fetchError } = await supabase
    .from("settings")
    .select("pin_hash")
    .single();

  if (fetchError || !settings) {
    return NextResponse.json({ error: "Settings row not found." }, { status: 500 });
  }

  // A PIN already exists: this is a change, not initial setup — require the
  // current PIN so a hijacked session can't silently swap in a new one.
  if (settings.pin_hash) {
    if (typeof currentPin !== "string") {
      return NextResponse.json(
        { error: "Current PIN is required to change your PIN." },
        { status: 400 }
      );
    }
    const matches = await bcrypt.compare(currentPin, settings.pin_hash);
    if (!matches) {
      return NextResponse.json({ error: "Current PIN is incorrect." }, { status: 401 });
    }
  }

  const pinHash = await bcrypt.hash(newPin, BCRYPT_ROUNDS);

  const { error: updateError } = await supabase
    .from("settings")
    .update({
      pin_hash: pinHash,
      pin_enabled: true,
      failed_pin_attempts: 0,
      pin_locked_until: null,
    })
    .eq("id", true);

  if (updateError) {
    return NextResponse.json({ error: "Failed to save PIN." }, { status: 500 });
  }

  await recordEvent(supabase, {
    actor: "user",
    action: settings.pin_hash ? "auth.pin_changed" : "auth.pin_set",
    summary: settings.pin_hash ? "PIN changed" : "PIN set up",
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
