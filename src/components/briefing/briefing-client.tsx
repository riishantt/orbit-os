"use client";

import { useState } from "react";
import { Sun, Moon, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { DailyBriefingView } from "@/components/briefing/daily-briefing-view";
import { WeeklyReviewView } from "@/components/briefing/weekly-review-view";
import { EodReviewModal } from "@/components/briefing/eod-review-modal";

interface BriefingClientProps {
  initialDaily: any;
  initialWeekly: any;
}

export function BriefingClient({ initialDaily, initialWeekly }: BriefingClientProps) {
  const [activeTab, setActiveTab] = useState<"daily" | "weekly">("daily");
  const [eodOpen, setEodOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto w-full">
      {/* Segmented Control Header */}
      <div className="flex items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-1.5 p-1 bg-muted/60 border rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab("daily")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all",
              activeTab === "daily"
                ? "bg-background text-foreground shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Sun className={cn("size-4", activeTab === "daily" ? "text-amber-500" : "text-muted-foreground")} />
            <span>Daily Briefing (§14.1)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("weekly")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all",
              activeTab === "weekly"
                ? "bg-background text-foreground shadow-sm font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Calendar className={cn("size-4", activeTab === "weekly" ? "text-primary" : "text-muted-foreground")} />
            <span>Weekly Review (§14.3)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setEodOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-xs shadow-sm transition-transform hover:scale-105 active:scale-95"
        >
          <Moon className="size-4" />
          <span>Launch End-of-Day Review (§14.2)</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="min-w-0 pt-2">
        {activeTab === "daily" && (
          <DailyBriefingView initialBriefing={initialDaily} onOpenEod={() => setEodOpen(true)} />
        )}
        {activeTab === "weekly" && <WeeklyReviewView review={initialWeekly} />}
      </div>

      {/* EOD Modal */}
      <EodReviewModal open={eodOpen} onOpenChange={setEodOpen} />
    </div>
  );
}
