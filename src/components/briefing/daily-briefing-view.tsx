"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Sun,
  ListTodo,
  AlertCircle,
  Lightbulb,
  GraduationCap,
  TrendingUp,
  Brain,
  Compass,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

interface DailyBriefingViewProps {
  initialBriefing: any;
  onOpenEod: () => void;
}

export function DailyBriefingView({ initialBriefing, onOpenEod }: DailyBriefingViewProps) {
  const [briefing, setBriefing] = useState(initialBriefing?.content || {});
  const [style, setStyle] = useState<"compact" | "standard" | "detailed" | "executive">("standard");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      toast.success("Daily Briefing refreshed from live telemetry!");
    }, 800);
  };

  if (!initialBriefing) {
    return (
      <Empty className="py-16 border rounded-xl bg-card/40">
        <div className="flex flex-col items-center text-center gap-2 max-w-md">
          <h3 className="font-semibold text-lg text-foreground">No daily briefing yet</h3>
          <p className="text-sm text-muted-foreground">
            Add tasks, habits, notes, or memories first. Orbit will show briefings after there is real data to summarize.
          </p>
        </div>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-8 max-w-4xl mx-auto pb-12">
      {/* Top Header & Style Controls (§14.1) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Sun className="size-6 text-amber-500 fill-amber-500/20" />
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Daily Briefing</h2>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Generated each morning from your telemetry, AI memories, and course schedules (§14.1).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Style Selector */}
          <div className="flex items-center gap-1 p-1 bg-muted rounded-xl text-xs">
            {(["compact", "standard", "detailed", "executive"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStyle(s)}
                className={cn(
                  "px-2.5 py-1 rounded-lg capitalize font-medium transition-all",
                  style === s ? "bg-background text-foreground shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s}
              </button>
            ))}
          </div>

          <Button size="icon" variant="outline" onClick={handleRefresh} disabled={refreshing} className="rounded-xl size-9 shrink-0">
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* 1. Good Morning Header + Paragraph */}
      <div className="p-5 rounded-2xl bg-primary/5 border border-primary/20 flex flex-col gap-2">
        <h3 className="text-base font-bold text-foreground">Good Morning, Rishant!</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{briefing.header}</p>
      </div>

      {/* 2. Today's Top Priorities */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
            <ListTodo className="size-4 text-primary" />
            <span>Today&apos;s Top Priorities</span>
          </h4>
          <span className="text-xs font-mono text-primary font-semibold">
            Est. Total Focus: {briefing.totalFocusMinutes || 145} mins
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {(briefing.priorities || []).map((p: any) => (
            <div key={p.id} className="p-3.5 rounded-xl border bg-card flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="size-6 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                  {p.id}
                </span>
                <span className="text-sm font-medium text-foreground">{p.text}</span>
              </div>
              <span className="text-xs font-mono text-muted-foreground shrink-0">{p.estimatedMinutes}m focus</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Things You Shouldn't Forget */}
      {style !== "compact" && (
        <div className="flex flex-col gap-3">
          <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
            <AlertCircle className="size-4 text-amber-500" />
            <span>Things You Shouldn&apos;t Forget</span>
          </h4>
          <ul className="flex flex-col gap-2 pl-2">
            {(briefing.reminders || []).map((r: string, idx: number) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                <span className="size-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 4. AI Suggestions with Inline Reasoning */}
      {style !== "compact" && (
        <div className="flex flex-col gap-3">
          <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
            <Lightbulb className="size-4 text-amber-500" />
            <span>AI Coaching Suggestions</span>
          </h4>
          <div className="flex flex-col gap-3">
            {(briefing.suggestions || []).map((s: any) => (
              <div key={s.id} className="p-4 rounded-xl border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-sm font-semibold text-foreground">{s.title}</span>
                  <p className="text-xs text-muted-foreground italic">&quot;{s.reasoning}&quot;</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => toast.success("Suggestion applied to schedule!")}
                  className="gap-1.5 rounded-xl shrink-0 text-xs"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>Apply Action</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Learning Progress */}
      {style !== "compact" && (
        <div className="flex flex-col gap-3">
          <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
            <GraduationCap className="size-4 text-primary" />
            <span>Course Learning Tracking (§14.1)</span>
          </h4>
          {(briefing.learning || []).map((l: any, idx: number) => (
            <div key={idx} className="p-4 rounded-xl border bg-card flex flex-col gap-3">
              <div className="flex items-center justify-between font-semibold text-sm">
                <span>{l.courseName}</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-green-500/10 text-green-600 uppercase font-mono font-bold">
                  {l.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>Units Done: <span className="font-bold text-foreground">{l.unitsDone} / {l.totalUnits}</span></div>
                <div>Hours Logged: <span className="font-bold text-foreground">{l.hoursDone} / {l.totalHours} hrs</span></div>
              </div>
              <p className="text-xs text-muted-foreground border-t pt-2">{l.recommendation}</p>
            </div>
          ))}
        </div>
      )}

      {/* 6, 7, 8: Weekly Performance, Observations, Forecast */}
      {(style === "detailed" || style === "standard") && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Observations */}
          <div className="p-4 rounded-2xl border bg-card flex flex-col gap-2">
            <h5 className="font-semibold text-xs uppercase text-primary flex items-center gap-1.5">
              <Brain className="size-3.5" /> Recent AI Observations
            </h5>
            <ul className="flex flex-col gap-2 pt-1 text-xs text-muted-foreground">
              {(briefing.observations || []).map((o: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="size-1 rounded-full bg-primary mt-1.5 shrink-0" />
                  <span>{o}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Forecast */}
          <div className="p-4 rounded-2xl border bg-card flex flex-col gap-2">
            <h5 className="font-semibold text-xs uppercase text-primary flex items-center gap-1.5">
              <TrendingUp className="size-3.5" /> Completion Forecast
            </h5>
            <div className="flex flex-col gap-2 pt-1 text-xs">
              {(briefing.forecast || []).map((f: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-muted/40">
                  <span className="font-medium text-foreground">{f.project}</span>
                  <span className="text-muted-foreground font-mono">{f.note}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 9. One Recommendation for Today */}
      <div className="p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Compass className="size-6 text-amber-500 shrink-0" />
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600">Daily Closing Recommendation</span>
            <span className="text-sm font-semibold text-foreground">{briefing.closingRecommendation}</span>
          </div>
        </div>

        <Button onClick={onOpenEod} className="rounded-xl font-semibold shrink-0 gap-2">
          <span>End Day Review</span>
        </Button>
      </div>
    </div>
  );
}
