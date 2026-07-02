"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";
import { DEFAULT_PHILOSOPHY_TEXT } from "@/lib/orbit-philosophy";

export async function getOrbitPhilosophy(): Promise<string> {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase.from("settings").select("*").maybeSingle();
  return (data as any)?.orbit_philosophy || DEFAULT_PHILOSOPHY_TEXT;
}

export async function updateOrbitPhilosophy(content: string): Promise<void> {
  const supabase = createSupabaseServerClient();

  const { data: existing } = await supabase.from("settings").select("id").maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from("settings")
      .update({ orbit_philosophy: content } as any)
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from("settings")
      .insert({ id: true, orbit_philosophy: content } as any);
    if (error) throw new Error(error.message);
  }

  await recordEvent(supabase, {
    actor: "user",
    action: "settings.philosophy_updated",
    summary: "Updated Orbit Philosophy content",
    entityType: "settings",
  });

  revalidatePath("/settings");
}
