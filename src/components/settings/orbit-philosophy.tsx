"use client";

import { Sparkles, ShieldCheck, HeartHandshake, Layers } from "lucide-react";

export function OrbitPhilosophy() {
  const principles = [
    { title: "AI assists. Humans decide.", desc: "Orbit proposes schedules, categories, and priorities, but you remain in full control of every commitment." },
    { title: "Every recommendation must be explainable.", desc: "When AI makes a suggestion or shifts an item, it explicitly shows why." },
    { title: "Your memories belong to you.", desc: "All context, logs, and preferences are stored locally in Postgres under your sole control." },
    { title: "Progress matters more than completion.", desc: "Skipped habits and rolled-over tasks are normal parts of life, not failures." },
    { title: "Reality is more important than planning.", desc: "When your schedule shifts unexpectedly, Orbit adjusts seamlessly without guilt trips." },
    { title: "Every decision should reduce decision fatigue.", desc: "Smart defaults and automated categorization minimize daily administrative friction." },
    { title: "Daily Flow is the center of Orbit.", desc: "Everything in the app serves to make your current day focused and actionable." },
    { title: "Every piece of data has one source of truth.", desc: "No duplicated storage across views. Every UI reflects the same underlying relational tables." },
    { title: "AI learns continuously.", desc: "Every manual categorization or scheduling correction fine-tunes your future recommendations." },
    { title: "AI memories are transparent.", desc: "You can inspect, edit, delete, or forget everything the AI knows about you at any time." },
    { title: "Orbit grows with you.", desc: "It doesn't force you to fit a rigid framework — it molds its behavior to your changing lifestyle." },
    { title: "Orbit is forgiving.", desc: "Nothing important disappears immediately. Everything uses soft-deletions and leaves a transparent audit trail." },
  ];

  return (
    <div className="flex flex-col gap-8 max-w-3xl">
      <div className="border-b pb-4">
        <h3 className="text-xl font-bold flex items-center gap-2 text-foreground">
          <Sparkles className="size-5 text-primary" />
          <span>The Orbit Philosophy</span>
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Core principles guiding the design and AI interaction model of your personal operating system.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {principles.map((p, idx) => (
          <div key={idx} className="flex flex-col gap-1.5 rounded-xl border border-border/70 p-4 bg-card/60">
            <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
              <span className="size-2 rounded-full bg-primary shrink-0" />
              <span>{p.title}</span>
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">{p.desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 flex flex-col gap-3">
        <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
          <ShieldCheck className="size-4 text-primary" />
          <span>Four Layers of Safety</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-muted-foreground">
          <div className="flex items-start gap-2">
            <span className="font-bold text-foreground">1.</span>
            <span>Confirmation before structural or destructive changes.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-foreground">2.</span>
            <span>Explainability for every AI recommendation.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-foreground">3.</span>
            <span>Activity Log showing who changed what and when.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-foreground">4.</span>
            <span>Trash so nothing important is ever lost by mistake.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
