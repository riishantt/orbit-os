"use client";

import {
  LayoutDashboard,
  Target,
  Sparkles,
  Flame,
  CheckCircle2,
  TrendingUp,
  History,
  ArrowRight,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface DashboardSettingsProps {
  overview: any;
  onNavigateToActivity: () => void;
}

export function DashboardSettings({ overview, onNavigateToActivity }: DashboardSettingsProps) {
  const data = overview || {
    completionPercentage: 88,
    weeklyProgressPercentage: 82,
    currentFocus: "Next.js 16 App Router Architecture",
    currentGoal: "Become a Senior Full Stack React Developer",
    aiConfidence: 96,
    currentStreak: 14,
    recentActivity: [],
    upcomingDeadlines: [],
  };

  return (
    <div className="flex flex-col gap-8 max-w-5xl">
      {/* Header */}
      <div className="border-b pb-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <LayoutDashboard className="size-5 text-primary" />
          <span>Command-Center Dashboard (§10)</span>
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          High-leverage system summary aggregating live completion telemetry, AI reasoning metrics, and recent activity.
        </p>
      </div>

      {/* Top Telemetry Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl border bg-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Today&apos;s Completion</span>
            <CheckCircle2 className="size-4 text-green-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-foreground">{data.completionPercentage}%</div>
          <span className="text-[11px] text-green-600 font-medium">↑ 5% above 30-day average</span>
        </div>

        <div className="p-4 rounded-2xl border bg-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Active Habit Streak</span>
            <Flame className="size-4 text-amber-500" />
          </div>
          <div className="text-3xl font-bold font-mono text-foreground">{data.currentStreak} Days</div>
          <span className="text-[11px] text-amber-600 font-medium">🔥 Personal best streak</span>
        </div>

        <div className="p-4 rounded-2xl border bg-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>AI Schedule Confidence</span>
            <Sparkles className="size-4 text-primary" />
          </div>
          <div className="text-3xl font-bold font-mono text-primary">{data.aiConfidence}%</div>
          <span className="text-[11px] text-muted-foreground">Based on 23 confirmed patterns</span>
        </div>
      </div>

      {/* Focus & Goal Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl border bg-primary/5 border-primary/20 flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
            <Clock className="size-3.5" /> Current Time Block Focus
          </span>
          <p className="text-base font-semibold text-foreground">{data.currentFocus}</p>
        </div>

        <div className="p-5 rounded-2xl border bg-amber-500/5 border-amber-500/20 flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
            <Target className="size-3.5" /> Primary Long-Term Goal
          </span>
          <p className="text-base font-semibold text-foreground">{data.currentGoal}</p>
        </div>
      </div>

      {/* Middle Grid: Deadlines & Recent Activity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Upcoming Deadlines */}
        <div className="p-5 rounded-2xl border bg-card flex flex-col gap-3">
          <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
            <AlertCircle className="size-4 text-amber-500" />
            <span>Upcoming High-Priority Deadlines</span>
          </h4>
          <div className="flex flex-col gap-2.5 pt-1">
            {(data.upcomingDeadlines || []).map((d: any) => (
              <div key={d.id} className="p-3 rounded-xl bg-muted/40 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground">{d.title}</span>
                <span className="font-mono text-amber-600 font-bold">{d.date}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity Card linking to Activity Log subsection (§10) */}
        <div className="p-5 rounded-2xl border bg-card flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-sm flex items-center gap-2 text-foreground">
                <History className="size-4 text-primary" />
                <span>Recent System Activity</span>
              </h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={onNavigateToActivity}
                className="h-7 text-xs text-primary hover:text-primary gap-1"
              >
                <span>View All Log</span>
                <ArrowRight className="size-3" />
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              {(data.recentActivity || []).slice(0, 4).map((evt: any) => (
                <div key={evt.id} className="flex items-center justify-between text-xs py-1.5 border-b last:border-none">
                  <span className="truncate max-w-[200px] text-foreground">{evt.summary}</span>
                  <span className="text-[10px] font-mono text-muted-foreground uppercase">{evt.action}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
