"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordEvent } from "@/lib/db/events";

export const DEFAULT_PHILOSOPHY_TEXT = `- **AI assists. Humans decide.** Orbit proposes schedules, categories, and priorities, but you remain in full control of every commitment.
- **Every recommendation must be explainable.** When AI makes a suggestion or shifts an item, it explicitly shows why.
- **Your memories belong to you.** All context, logs, and preferences are stored locally in Postgres under your sole control.
- **Progress matters more than completion.** Skipped habits and rolled-over tasks are normal parts of life, not failures.
- **Reality is more important than planning.** When your schedule shifts unexpectedly, Orbit adjusts seamlessly without guilt trips.
- **Every decision should reduce decision fatigue.** Smart defaults and automated categorization minimize daily administrative friction.
- **Daily Flow is the center of Orbit.** Everything in the app serves to make your current day focused and actionable.
- **Every piece of data has one source of truth.** No duplicated storage across views. Every UI reflects the same underlying relational tables.
- **AI learns continuously.** Every manual categorization or scheduling correction fine-tunes your future recommendations.
- **AI memories are transparent.** You can inspect, edit, delete, or forget everything the AI knows about you at any time.
- **Orbit grows with you.** It doesn't force you to fit a rigid framework — it molds its behavior to your changing lifestyle.
- **Orbit is forgiving.** Nothing important disappears immediately. Everything uses soft-deletions and leaves a transparent audit trail.

### Four Layers of Safety
1. Confirmation before structural or destructive changes.
2. Explainability for every AI recommendation.
3. Activity Log showing who changed what and when.
4. Trash so nothing important is ever lost by mistake.`;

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
