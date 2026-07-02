"use client";

import { useState } from "react";
import { MessageSquare, Lightbulb, Sparkles, Calendar, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChatTab } from "@/components/ai/chat-tab";
import { SuggestionsTab } from "@/components/ai/suggestions-tab";
import { AskAiTab } from "@/components/ai/ask-ai-tab";

interface AiClientProps {
  initialSuggestions: any[];
}

const TABS = [
  { id: "chat", label: "Chat Assistant", icon: MessageSquare, badge: "Live" },
  { id: "suggestions", label: "Coaching & Suggestions", icon: Lightbulb, badge: "Explainable" },
  { id: "ask", label: "Ask AI", icon: Search },
  { id: "insights", label: "Insights", icon: Sparkles, badge: "Phase 5" },
  { id: "weekly", label: "Weekly Review", icon: Calendar, badge: "Phase 5" },
];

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
              {tab.badge && (
                <span
                  className={cn(
                    "text-[9px] px-1.5 py-0.2 rounded font-mono",
                    isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Tab Rendering */}
      <div className="min-w-0">
        {activeTab === "chat" && <ChatTab />}
        {activeTab === "suggestions" && <SuggestionsTab initialSuggestions={initialSuggestions} />}
        {activeTab === "ask" && <AskAiTab />}

        {(activeTab === "insights" || activeTab === "weekly") && (
          <div className="flex flex-col items-center justify-center py-20 border rounded-2xl bg-card/40 text-center gap-3">
            <Sparkles className="size-8 text-primary/40 animate-pulse" />
            <h3 className="font-semibold text-base">
              {TABS.find((t) => t.id === activeTab)?.label}
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm">
              Deep behavioral pattern recognition and automated weekly summaries will arrive in Phase 5 alongside AI Memory cron jobs.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
