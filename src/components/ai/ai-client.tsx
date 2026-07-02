"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { MessageSquare, Lightbulb, Sparkles, Calendar, Search, Clock, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChatTab } from "@/components/ai/chat-tab";
import { SuggestionsTab } from "@/components/ai/suggestions-tab";
import { AskAiTab } from "@/components/ai/ask-ai-tab";
import { WeeklyReviewView } from "@/components/briefing/weekly-review-view";
import { updateSuggestionStatus } from "@/app/(app)/ai/actions";
import { getOrGenerateWeeklyReview } from "@/app/(app)/briefing/actions";

interface AiClientProps {
  initialSuggestions: any[];
}

interface TabItem {
  id: string;
  label: string;
  icon: any;
  badge?: string;
}

const TABS: TabItem[] = [
  { id: "chat", label: "Chat Assistant", icon: MessageSquare, badge: "Live" },
  { id: "suggestions", label: "Coaching & Suggestions", icon: Lightbulb, badge: "Explainable" },
  { id: "ask", label: "Ask AI", icon: Search },
  { id: "insights", label: "Insights", icon: Sparkles },
  { id: "weekly", label: "Weekly Review", icon: Calendar },
];

function InsightsTab({ initialSuggestions }: { initialSuggestions: any[] }) {
  const [insights, setInsights] = useState<any[]>(
    (initialSuggestions || []).filter((s) => s.type === "coaching" || s.type === "insight")
  );
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleAction = async (id: string, status: "accepted" | "dismissed" | "later") => {
    setLoadingId(id);
    try {
      await updateSuggestionStatus(id, status as any);
      toast.success(
        status === "accepted"
          ? "Insight accepted & applied"
          : status === "dismissed"
          ? "Insight dismissed"
          : "Insight postponed for later"
      );
      setInsights((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status } : s))
      );
    } catch {
      toast.error("Failed to update insight status");
    } finally {
      setLoadingId(null);
    }
  };

  if (insights.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 border rounded-2xl bg-card/40 text-center gap-3">
        <Sparkles className="size-8 text-primary/40" />
        <h3 className="font-semibold text-base text-foreground">No insights yet</h3>
        <p className="text-xs text-muted-foreground max-w-sm">
          No insights yet — check back after a few days of activity
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Sparkles className="size-5 text-primary" />
          <span>Behavioral Pattern Insights (§5.8)</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Deep patterns discovered from recent task occurrences and habit telemetry.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {insights.map((s) => {
          const isAccepted = s.status === "accepted";
          const isDismissed = s.status === "dismissed";
          const isLater = s.status === "later";
          const reasoningObj = s.reasoning || {};
          const factors = reasoningObj.factors || reasoningObj.reasons || [];

          return (
            <div
              key={s.id}
              className={cn(
                "border rounded-2xl p-5 bg-card transition-all flex flex-col gap-4",
                isAccepted && "border-green-500/30 bg-green-500/5 opacity-70",
                isDismissed && "opacity-50",
                isLater && "border-amber-500/30 bg-amber-500/5 opacity-80"
              )}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "text-[10px] uppercase font-bold px-2 py-0.5 rounded-full",
                      s.type === "coaching" ? "bg-amber-500/10 text-amber-600" : "bg-primary/10 text-primary"
                    )}
                  >
                    {s.type}
                  </span>
                  <h4 className="font-semibold text-base text-foreground">{s.title}</h4>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.description}</p>
              </div>

              {/* Reasoning Card */}
              {(factors.length > 0 || reasoningObj.confidence || reasoningObj.dataRange) && (
                <div className="flex flex-col gap-2 p-3.5 bg-muted/40 border rounded-xl text-xs">
                  <div className="flex items-center justify-between text-muted-foreground font-semibold uppercase tracking-wider text-[10px]">
                    <span>AI Reasoning Breakdown</span>
                    {reasoningObj.confidence && (
                      <span className="text-primary font-bold">{reasoningObj.confidence} Confidence</span>
                    )}
                  </div>
                  {factors.length > 0 && (
                    <ul className="flex flex-col gap-1.5 pt-1">
                      {factors.map((factor: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="size-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                          <span className="text-foreground">{factor}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {reasoningObj.dataRange && (
                    <div className="text-[10px] text-muted-foreground pt-2 border-t mt-1">
                      Evaluated over: <span className="font-medium text-foreground">{reasoningObj.dataRange}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-1">
                {s.status === "pending" ? (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleAction(s.id, "dismissed")}
                      disabled={loadingId === s.id}
                      className="text-xs text-muted-foreground rounded-xl"
                    >
                      Dismiss
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAction(s.id, "later")}
                      disabled={loadingId === s.id}
                      className="text-xs rounded-xl flex items-center gap-1.5"
                    >
                      <Clock className="size-3.5" />
                      <span>Later</span>
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleAction(s.id, "accepted")}
                      disabled={loadingId === s.id}
                      className="gap-1 text-xs rounded-xl font-semibold flex items-center"
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>Accept</span>
                    </Button>
                  </>
                ) : (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full",
                      isAccepted
                        ? "bg-green-500/10 text-green-600"
                        : isLater
                        ? "bg-amber-500/10 text-amber-600"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {isAccepted ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : isLater ? (
                      <Clock className="size-3.5" />
                    ) : (
                      <XCircle className="size-3.5" />
                    )}
                    {s.status.toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeeklyReviewTab() {
  const [review, setReview] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getOrGenerateWeeklyReview()
      .then((res) => {
        setReview(res);
      })
      .catch(() => {
        setReview(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20 text-sm text-muted-foreground">
        Loading Weekly Review...
      </div>
    );
  }

  return <WeeklyReviewView review={review} />;
}

export function AiClient({ initialSuggestions }: AiClientProps) {
  const [activeTab, setActiveTab] = useState("chat");

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto w-full">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">AI Intelligence Center</h1>
        <p className="text-sm text-muted-foreground">
          Interact with Orbit via natural language, voice transcription, and tool-calling execution plans (§4 & §13).
        </p>
      </div>

      {/* Segmented Control Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-muted/60 border rounded-xl overflow-x-auto">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap",
                isActive
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("size-3.5", isActive ? "text-primary" : "text-muted-foreground")} />
              <span>{tab.label}</span>
              {tab.badge ? (
                <span
                  className={cn(
                    "text-[9px] px-1.5 py-0.2 rounded font-mono",
                    isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  )}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Main Tab Rendering */}
      <div className="min-w-0">
        {activeTab === "chat" && <ChatTab />}
        {activeTab === "suggestions" && <SuggestionsTab initialSuggestions={initialSuggestions} />}
        {activeTab === "ask" && <AskAiTab />}
        {activeTab === "insights" && <InsightsTab initialSuggestions={initialSuggestions} />}
        {activeTab === "weekly" && <WeeklyReviewTab />}
      </div>
    </div>
  );
}
