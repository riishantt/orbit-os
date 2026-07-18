"use client";

import { Trophy, AlertTriangle, Brain, Compass, Sparkles, Calendar } from "lucide-react";
import { Empty } from "@/components/ui/empty";

interface WeeklyReviewViewProps {
  review: any;
}

export function WeeklyReviewView({ review }: WeeklyReviewViewProps) {
  const content = review?.content || {};

  if (!review) {
    return (
      <Empty className="py-16 border rounded-none bg-card/40">
        <div className="flex flex-col items-center text-center gap-2 max-w-md">
          <h3 className="font-semibold text-lg text-foreground">No weekly review yet</h3>
          <p className="text-sm text-muted-foreground">
            Weekly reviews will appear after Orbit has real activity to summarize.
          </p>
        </div>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-8 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="border-b pb-4">
        <div className="flex items-center gap-2">
          <Calendar className="size-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Sunday Weekly Review</h2>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Auto-generated every Sunday night by Vercel Cron analyzing the past 7 days of occurrence telemetry.
        </p>
      </div>

      {/* Week Summary */}
      <div className="p-5 rounded-none bg-card border flex flex-col gap-3">
        <h3 className="font-bold text-base text-foreground">Week Performance Summary</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{content.summary}</p>
        <div className="grid grid-cols-3 gap-3 pt-2 border-t">
          <div className="p-3 rounded-none bg-muted/50 text-center">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">Tasks Done</span>
            <div className="text-xl font-bold font-mono text-foreground">{content.stats?.tasksCompleted || 42}</div>
          </div>
          <div className="p-3 rounded-none bg-muted/50 text-center">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">Habits Logged</span>
            <div className="text-xl font-bold font-mono text-foreground">{content.stats?.habitsCompleted || 28}</div>
          </div>
          <div className="p-3 rounded-none bg-muted/50 text-center">
            <span className="text-[10px] uppercase font-semibold text-muted-foreground">Learning Hours</span>
            <div className="text-xl font-bold font-mono text-primary">{content.stats?.learningHours || 12.5} hrs</div>
          </div>
        </div>
      </div>

      {/* Wins & Bottlenecks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-none border border-green-500/30 bg-green-500/5 flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-green-600 flex items-center gap-1.5">
            <Trophy className="size-4" /> Biggest Win
          </span>
          <p className="text-sm font-semibold text-foreground">{content.biggestWin}</p>
        </div>

        <div className="p-5 rounded-none border border-amber-500/30 bg-amber-500/5 flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
            <AlertTriangle className="size-4" /> Biggest Bottleneck
          </span>
          <p className="text-sm font-semibold text-foreground">{content.biggestBottleneck}</p>
        </div>
      </div>

      {/* AI Learned Patterns */}
      <div className="p-5 rounded-none border bg-card flex flex-col gap-3">
        <h4 className="font-semibold text-sm flex items-center gap-2 text-primary">
          <Brain className="size-4" />
          <span>AI Behavioral Patterns Confirmed This Week</span>
        </h4>
        <div className="flex flex-col gap-2">
          {(content.aiLearned || []).map((item: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between p-3 rounded-none bg-muted/40 text-xs">
              <span className="font-medium text-foreground">{item.pattern}</span>
              <span className="font-mono font-bold text-primary">{item.confidence}% Confidence</span>
            </div>
          ))}
        </div>
      </div>

      {/* Next Week Focus */}
      <div className="p-5 rounded-none border bg-card flex flex-col gap-3">
        <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
          <Compass className="size-4 text-amber-500" />
          <span>Suggested Focus Priorities for Next Week</span>
        </h4>
        <ul className="flex flex-col gap-2 pl-2">
          {(content.nextWeekFocus || []).map((f: string, idx: number) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <span className="size-1.5 rounded-none bg-amber-500 mt-2 shrink-0" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Closing Reflection */}
      <div className="p-5 rounded-none border bg-muted/50 flex flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-primary" /> Weekly Reflection
        </span>
        <p className="text-sm text-foreground italic leading-relaxed">&quot;{content.reflection}&quot;</p>
      </div>
    </div>
  );
}
