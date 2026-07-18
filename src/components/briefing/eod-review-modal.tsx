"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Star, CheckCircle2, Sparkles, GraduationCap, Moon } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { submitEodReview, getTodayStats } from "@/app/(app)/briefing/actions";

interface EodReviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SLOWED_FACTORS = [
  "Procrastination",
  "Distractions",
  "Low Energy",
  "Too Much Work",
  "Bad Planning",
  "Other",
];

export function EodReviewModal({ open, onOpenChange }: EodReviewModalProps) {
  const [rating, setRating] = useState(4);
  const [factors, setFactors] = useState<string[]>([]);
  const [achievement, setAchievement] = useState("");
  const [memoryNote, setMemoryNote] = useState("");
  const [realism, setRealism] = useState("Yes");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ tasksCompleted: 0, tasksTotal: 0, habitsCompleted: 0, habitsTotal: 0, focusTime: 0 });

  // Fetch real stats when opened
  useState(() => {
    if (open) {
      getTodayStats().then(setStats);
    }
  });

  const toggleFactor = (factor: string) => {
    setFactors((prev) =>
      prev.includes(factor) ? prev.filter((f) => f !== factor) : [...prev, factor]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await submitEodReview({
        rating,
        slowedDownFactors: factors,
        biggestAchievement: achievement,
        memoryNote,
        scheduleRealism: realism,
      });

      if (res.success) {
        toast.success("End-of-Day Review logged & AI Memory updated!");
        onOpenChange(false);
      } else {
        toast.error("Failed to save review");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-6 rounded-none max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Moon className="size-5 text-primary" />
            <span>End-of-Day Review</span>
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Questions ask only what telemetry cannot automatically detect. Feeds tonight&apos;s AI analysis.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6 pt-2">
          {/* Summary Telemetry Card */}
          <div className="grid grid-cols-3 gap-2 p-3.5 rounded-none bg-muted/60 text-center">
            <div>
              <span className="text-[10px] uppercase text-muted-foreground font-semibold">Tasks Done</span>
              <div className="text-base font-bold font-mono">{stats.tasksCompleted} / {stats.tasksTotal}</div>
            </div>
            <div>
              <span className="text-[10px] uppercase text-muted-foreground font-semibold">Habits</span>
              <div className="text-base font-bold font-mono">{stats.habitsCompleted} / {stats.habitsTotal}</div>
            </div>
            <div>
              <span className="text-[10px] uppercase text-muted-foreground font-semibold">Focus Time</span>
              <div className="text-base font-bold font-mono">{stats.focusTime}m</div>
            </div>
          </div>

          {/* Productivity Rating */}
          <Field>
            <FieldLabel>How would you rate your productivity today?</FieldLabel>
            <div className="flex items-center gap-2 pt-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1.5 rounded-none transition-transform hover:scale-110 focus:outline-none"
                >
                  <Star
                    className={cn(
                      "size-7",
                      star <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"
                    )}
                  />
                </button>
              ))}
              <span className="text-xs font-semibold ml-2 text-muted-foreground">{rating} / 5 Stars</span>
            </div>
          </Field>

          {/* What slowed you down? */}
          <Field>
            <FieldLabel>What slowed you down?</FieldLabel>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {SLOWED_FACTORS.map((f) => {
                const selected = factors.includes(f);
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => toggleFactor(f)}
                    className={cn(
                      "p-2.5 rounded-none border text-xs font-medium text-left transition-all flex items-center justify-between",
                      selected ? "border-primary bg-primary/10 text-primary font-semibold" : "bg-card hover:bg-muted/50"
                    )}
                  >
                    <span>{f}</span>
                    {selected && <CheckCircle2 className="size-3.5" />}
                  </button>
                );
              })}
            </div>
          </Field>


          {/* Biggest achievement */}
          <Field>
            <FieldLabel>Biggest achievement today?</FieldLabel>
            <Input
              placeholder="e.g. Completed Server Actions refactor"
              value={achievement}
              onChange={(e) => setAchievement(e.target.value)}
            />
          </Field>

          {/* Anything Orbit should remember? */}
          <Field>
            <FieldLabel className="flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-primary" />
              <span>Anything Orbit should remember? (Writes to AI Memory)</span>
            </FieldLabel>
            <Input
              placeholder="e.g. Remember that I work best after drinking coffee around 10 AM"
              value={memoryNote}
              onChange={(e) => setMemoryNote(e.target.value)}
            />
          </Field>

          {/* Was today's schedule realistic? */}
          <Field>
            <FieldLabel>Was today&apos;s schedule realistic?</FieldLabel>
            <div className="grid grid-cols-4 gap-2 pt-1">
              {["Yes", "No", "Too Easy", "Too Hard"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRealism(opt)}
                  className={cn(
                    "p-2 rounded-none border text-xs font-medium transition-colors",
                    realism === opt ? "bg-primary text-primary-foreground font-semibold" : "bg-card hover:bg-muted"
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          </Field>

          <DialogFooter className="pt-2 border-t">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="gap-2 font-semibold">
              <Moon className="size-4" />
              <span>{loading ? "Submitting..." : "Complete Day & Update Memory"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
