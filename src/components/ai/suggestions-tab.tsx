"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Sparkles,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Brain,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import { updateSuggestionStatus } from "@/app/(app)/ai/actions";

interface SuggestionsTabProps {
  initialSuggestions: any[];
}

export function SuggestionsTab({ initialSuggestions }: SuggestionsTabProps) {
  const [suggestions, setSuggestions] = useState<any[]>(initialSuggestions);
  const [selectedReasoning, setSelectedReasoning] = useState<{ title: string; reasoning: any } | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleAction = async (id: string, status: "accepted" | "dismissed") => {
    setLoadingId(id);
    try {
      await updateSuggestionStatus(id, status);
      toast.success(`Suggestion ${status === "accepted" ? "accepted & applied" : "dismissed"}`);
      setSuggestions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status } : s))
      );
    } catch {
      toast.error("Failed to update suggestion status");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Lightbulb className="size-5 text-amber-500" />
          <span>AI Coaching & Insights (§11)</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Every suggestion is generated with explainable reasoning stored at creation time (§13.3).
        </p>
      </div>

      {suggestions.length === 0 ? (
        <Empty className="py-16 border rounded-xl bg-card/40">
          <div className="flex flex-col items-center text-center gap-2 max-w-md">
            <h3 className="font-semibold text-lg text-foreground">No AI suggestions yet</h3>
            <p className="text-sm text-muted-foreground">
              Suggestions will appear after Orbit has real activity patterns to analyze.
            </p>
          </div>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {suggestions.map((s) => {
          const isAccepted = s.status === "accepted";
          const isDismissed = s.status === "dismissed";

          return (
            <div
              key={s.id}
              className={cn(
                "border rounded-2xl p-5 bg-card transition-all flex flex-col md:flex-row md:items-center justify-between gap-4",
                isAccepted && "border-green-500/30 bg-green-500/5 opacity-70",
                isDismissed && "opacity-50"
              )}
            >
              <div className="flex flex-col gap-2 min-w-0 flex-1">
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

              {/* Action & Explainability Buttons */}
              <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                {/* Explainability "Why?" Button (§13.3) */}
                {s.reasoning && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedReasoning({ title: s.title, reasoning: s.reasoning })}
                    className="gap-1.5 text-xs rounded-xl border-dashed"
                  >
                    <HelpCircle className="size-3.5 text-primary" />
                    <span>Why?</span>
                  </Button>
                )}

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
                      onClick={() => handleAction(s.id, "accepted")}
                      disabled={loadingId === s.id}
                      className="gap-1 text-xs rounded-xl font-semibold"
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>Accept</span>
                    </Button>
                  </>
                ) : (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full",
                      isAccepted ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {isAccepted ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
                    {s.status.toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          );
          })}
        </div>
      )}

      {/* Explainable Reasoning Dialog (§13.3) */}
      <Dialog open={!!selectedReasoning} onOpenChange={(open) => !open && setSelectedReasoning(null)}>
        <DialogContent className="max-w-md p-6 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Brain className="size-5 text-primary" />
              <span>AI Reasoning Breakdown</span>
            </DialogTitle>
          </DialogHeader>

          {selectedReasoning && (
            <div className="flex flex-col gap-4 pt-2">
              <div className="p-3 rounded-xl bg-muted/50 text-sm font-medium">
                &quot;{selectedReasoning.title}&quot;
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase">Key Factors Evaluated</span>
                <ul className="flex flex-col gap-1.5 text-xs">
                  {(selectedReasoning.reasoning.factors || []).map((factor: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="size-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                      <span className="text-foreground">{factor}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t text-xs">
                <div className="flex flex-col">
                  <span className="text-muted-foreground">Confidence Score</span>
                  <span className="font-bold text-base text-primary">
                    {selectedReasoning.reasoning.confidence || "90%"}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-muted-foreground">Data Window</span>
                  <span className="font-semibold text-sm">
                    {selectedReasoning.reasoning.dataRange || "Last 30 days"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
