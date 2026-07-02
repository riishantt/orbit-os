"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Brain,
  Pin,
  Lock,
  Unlock,
  Trash2,
  Plus,
  Sparkles,
  Target,
  User,
  Activity,
  Compass,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  createMemory,
  toggleMemoryFlag,
  deleteMemory,
  createGoal,
  deleteGoal,
} from "@/app/(app)/settings/memory-actions";

interface MemorySettingsProps {
  initialMemories: any[];
  initialGoals: any[];
}

export function MemorySettings({ initialMemories, initialGoals }: MemorySettingsProps) {
  const [memories, setMemories] = useState<any[]>(initialMemories);
  const [goals, setGoals] = useState<any[]>(initialGoals);
  const [addOpen, setAddOpen] = useState(false);
  const [addGoalOpen, setAddGoalOpen] = useState(false);
  const [newCat, setNewCat] = useState("personal_profile");
  const [newContent, setNewContent] = useState("");
  const [goalName, setGoalName] = useState("");
  const [goalDesc, setGoalDesc] = useState("");
  const [loading, setLoading] = useState(false);

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim() || loading) return;
    setLoading(true);
    try {
      const res = await createMemory(newCat, newContent);
      if (res.success && res.memory) {
        setMemories((prev) => [res.memory, ...prev]);
        toast.success("Memory added successfully!");
        setNewContent("");
        setAddOpen(false);
      } else {
        toast.error(res.error || "Failed to add memory");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFlag = async (id: string, flag: "pinned" | "locked", currentVal: boolean) => {
    const newVal = !currentVal;
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, [flag]: newVal } : m))
    );
    await toggleMemoryFlag(id, flag, newVal);
    toast.success(`Memory ${flag === "pinned" ? (newVal ? "pinned" : "unpinned") : (newVal ? "locked from AI updates" : "unlocked")}`);
  };

  const handleDelete = async (id: string) => {
    if (id.startsWith("mem-")) {
      toast.info("This is example data — add a real entry to test deletion.");
      return;
    }
    const res = await deleteMemory(id);
    if (res?.success) {
      setMemories((prev) => prev.filter((m) => m.id !== id));
      toast.success("Memory forgotten & soft-deleted");
    } else {
      toast.error(res?.error || "Failed to delete memory");
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName.trim() || loading) return;
    setLoading(true);
    try {
      const res = await createGoal(goalName, goalDesc, "2026-12-31");
      if (res.success && res.goal) {
        setGoals((prev) => [res.goal, ...prev]);
        toast.success("Goal created!");
        setGoalName("");
        setGoalDesc("");
        setAddGoalOpen(false);
      } else {
        toast.error(res.error || "Failed to create goal");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    if (id.startsWith("goal-")) {
      toast.info("This is example data — add a real entry to test deletion.");
      return;
    }
    const res = await deleteGoal(id);
    if (res?.success) {
      setGoals((prev) => prev.filter((g) => g.id !== id));
      toast.success("Goal deleted to Trash repository");
    } else {
      toast.error(res?.error || "Failed to delete goal");
    }
  };

  const categories = [
    { id: "personal_profile", label: "Personal Profile", icon: User, desc: "Explicit identity & preferences" },
    { id: "behavioral", label: "Behavioral Memory", icon: Activity, desc: "Auto-learned habits & timing patterns" },
    { id: "active_context", label: "Active Context", icon: Compass, desc: "Current exams, deadlines & projects" },
    { id: "knowledge_source", label: "Knowledge Sources", icon: BookOpen, desc: "Aggregated telemetry & confidence factors" },
  ];

  return (
    <div className="flex flex-col gap-8 max-w-5xl">
      {/* Header & Evolution Summary (§13.4) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Brain className="size-5 text-primary" />
            <span>AI Memory & Goals (§13)</span>
          </h3>
          <p className="text-sm text-muted-foreground">
            Inspect, edit, pin, lock, or permanently forget any observation stored in Orbit&apos;s AI Memory.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAddGoalOpen(true)} className="gap-1.5 text-xs">
            <Target className="size-3.5 text-amber-500" />
            <span>New Goal</span>
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)} className="gap-1.5 text-xs">
            <Plus className="size-3.5" />
            <span>Add Memory</span>
          </Button>
        </div>
      </div>

      {/* Memory Evolution Dashboard */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {categories.map((c) => {
          const Icon = c.icon;
          const count = memories.filter((m) => m.category === c.id).length;
          return (
            <div key={c.id} className="p-3.5 rounded-xl border bg-card flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">{c.label}</span>
                <Icon className="size-4 text-primary" />
              </div>
              <span className="text-2xl font-bold font-mono text-foreground">{count}</span>
            </div>
          );
        })}
      </div>

      {/* Goals Section (§13.2) */}
      <div className="flex flex-col gap-3 border rounded-2xl p-5 bg-card">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-sm flex items-center gap-2">
            <Target className="size-4 text-amber-500" />
            <span>AI Reasoning Goals Layer (§13.2)</span>
          </h4>
          <span className="text-xs text-muted-foreground">Not shown in task dropdowns — powers AI recommendations</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {goals.map((g) => (
            <div key={g.id} className="p-4 rounded-xl border bg-background/60 flex flex-col gap-2 relative group">
              <div className="flex items-center justify-between font-semibold text-sm pr-6">
                <span>{g.name}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 font-bold">
                    {g.status}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => handleDeleteGoal(g.id)}
                    title="Delete Goal"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
              {g.description && <p className="text-xs text-muted-foreground">{g.description}</p>}
              {g.goal_links && g.goal_links.length > 0 && (
                <div className="flex items-center gap-1.5 pt-1.5 border-t mt-1 text-[11px] text-muted-foreground">
                  <span>Linked Entities:</span>
                  <span className="font-semibold text-foreground">
                    {g.goal_links.map((gl: any) => gl.entity_id).join(", ")}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Grouped Memory Feeds */}
      {categories.map((cat) => {
        const catMemories = memories.filter((m) => m.category === cat.id);
        const Icon = cat.icon;

        return (
          <div key={cat.id} className="flex flex-col gap-3 border rounded-2xl p-5 bg-card">
            <div className="flex items-center justify-between border-b pb-2.5">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Icon className="size-4 text-primary" />
                <span>{cat.label}</span>
              </div>
              <span className="text-xs text-muted-foreground">{cat.desc}</span>
            </div>

            {catMemories.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No memories recorded in this section yet.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {catMemories.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "p-3.5 rounded-xl border bg-background/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors",
                      m.pinned && "border-primary/40 bg-primary/5"
                    )}
                  >
                    <div className="flex flex-col gap-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {m.pinned && <Pin className="size-3.5 text-primary fill-primary shrink-0" />}
                        <span className="text-sm font-medium text-foreground">{m.content}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-mono">
                        <span>Source: {m.source_summary || "Observation"}</span>
                        {m.confidence_score !== null && (
                          <span className="text-primary font-semibold">Confidence: {m.confidence_score}%</span>
                        )}
                        {m.learned_from_days && <span>({m.learned_from_days}d history)</span>}
                      </div>
                    </div>

                    {/* Memory Manager Controls (§13.4) */}
                    <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleToggleFlag(m.id, "pinned", !!m.pinned)}
                        title={m.pinned ? "Unpin memory" : "Pin memory to top"}
                        className="size-8 rounded-lg text-muted-foreground hover:text-primary"
                      >
                        <Pin className={cn("size-3.5", m.pinned && "fill-primary text-primary")} />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleToggleFlag(m.id, "locked", !!m.locked)}
                        title={m.locked ? "Locked from AI updates" : "Unlock for AI updates"}
                        className="size-8 rounded-lg text-muted-foreground hover:text-amber-500"
                      >
                        {m.locked ? <Lock className="size-3.5 text-amber-500" /> : <Unlock className="size-3.5" />}
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDelete(m.id)}
                        title="Forget and purge memory"
                        className="size-8 rounded-lg text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Add Memory Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md p-6 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Sparkles className="size-4 text-primary" /> Add Explicit AI Memory
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddMemory} className="flex flex-col gap-4 pt-2">
            <Field>
              <FieldLabel>Memory Section</FieldLabel>
              <Select value={newCat} onValueChange={(val) => val && setNewCat(val)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="personal_profile">Personal Profile</SelectItem>
                  <SelectItem value="active_context">Active Context</SelectItem>
                  <SelectItem value="preference">Preference</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Observation / Rule</FieldLabel>
              <Input
                placeholder="e.g. 'Always schedule heavy coding blocks before 2 PM'"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                required
              />
            </Field>
            <DialogFooter className="mt-2">
              <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                Save Memory
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Goal Modal */}
      <Dialog open={addGoalOpen} onOpenChange={setAddGoalOpen}>
        <DialogContent className="max-w-md p-6 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Target className="size-4 text-amber-500" /> Create AI Reasoning Goal
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateGoal} className="flex flex-col gap-4 pt-2">
            <Field>
              <FieldLabel>Goal Title</FieldLabel>
              <Input
                placeholder="e.g. 'Master Next.js Full Stack Dev'"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel>Description / Success Criteria</FieldLabel>
              <Input
                placeholder="Complete 22 units of React course before December"
                value={goalDesc}
                onChange={(e) => setGoalDesc(e.target.value)}
              />
            </Field>
            <DialogFooter className="mt-2">
              <Button type="button" variant="ghost" onClick={() => setAddGoalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                Create Goal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
