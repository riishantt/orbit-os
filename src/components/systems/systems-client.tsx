"use client";

import { useState, useTransition } from "react";
import {
  ClipboardList,
  Plus,
  Trash2,
  RotateCcw,
  Pencil,
  PlusCircle,
  X,
  Search,
  BookOpen,
  HelpCircle,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty } from "@/components/ui/empty";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  FieldGroup,
  Field,
  FieldLabel,
  FieldDescription,
} from "@/components/ui/field";

import {
  createSystem,
  updateSystem,
  deleteSystem,
  toggleStep,
  resetSystem,
  type System,
  type SystemStep,
} from "@/app/(app)/systems/actions";

interface SystemsClientProps {
  initialSystems: System[];
}

const SYSTEM_TEMPLATES = [
  {
    name: "🍳 Carbonara Pasta Recipe",
    description: "Authentic Roman Spaghetti alla Carbonara workflow",
    steps: [
      "Bring a large pot of salted water to a boil and cook pasta",
      "Cut guanciale or pancetta into cubes and fry until crispy",
      "Whisk egg yolks and grated Pecorino Romano with black pepper in a bowl",
      "Drain pasta, reserving some pasta water",
      "Combine pasta and crispy meat in the pan off-heat",
      "Pour in the egg mixture and toss quickly to form a creamy sauce",
      "Serve hot topped with extra Pecorino and cracked black pepper",
    ],
  },
  {
    name: "🚀 Production Deployment",
    description: "Standard checklist for a safe production release",
    steps: [
      "Pull latest changes from main and run tests locally",
      "Check environment variables and update production configs",
      "Run production build step successfully",
      "Deploy code to production platform (e.g. Vercel, Fly.io, AWS)",
      "Run database migrations and check logs",
      "Perform smoke tests on critical paths (login, payments)",
      "Check server health and error reporting dashboard",
    ],
  },
  {
    name: "🌱 New Project Setup",
    description: "Initial repository and tooling setup steps",
    steps: [
      "Initialize Git repository and create .gitignore file",
      "Configure package.json, TypeScript, and install base dependencies",
      "Set up formatting and linting (Prettier, ESLint)",
      "Configure TailwindCSS and design tokens",
      "Set up database schema and local connection pool",
      "Configure basic CI/CD pipeline for commits",
      "Create README.md with setup instructions",
    ],
  },
];

export function SystemsClient({ initialSystems }: SystemsClientProps) {
  const [systems, setSystems] = useState<System[]>(initialSystems);
  const [searchQuery, setSearchQuery] = useState("");
  const [, startTransition] = useTransition();

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newSteps, setNewSteps] = useState<string[]>([""]);

  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingSystem, setEditingSystem] = useState<System | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editSteps, setEditSteps] = useState<{ id?: string; text: string; is_completed?: boolean }[]>([]);

  // Action status indicators
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  // Filter systems by search query
  const filteredSystems = systems.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Step Toggling (Optimistic UI update)
  const handleToggle = (stepId: string, systemId: string, isCompleted: boolean) => {
    // 1. Optimistic Update in State
    setSystems((prev) =>
      prev.map((sys) => {
        if (sys.id !== systemId) return sys;
        return {
          ...sys,
          steps: sys.steps?.map((step) =>
            step.id === stepId ? { ...step, is_completed: isCompleted } : step
          ),
        };
      })
    );

    // 2. Call Server Action
    startTransition(async () => {
      const res = await toggleStep(stepId, isCompleted);
      if (!res.success) {
        toast.error(res.error || "Failed to update item");
        // Revert State
        setSystems((prev) =>
          prev.map((sys) => {
            if (sys.id !== systemId) return sys;
            return {
              ...sys,
              steps: sys.steps?.map((step) =>
                step.id === stepId ? { ...step, is_completed: !isCompleted } : step
              ),
            };
          })
        );
      }
    });
  };

  // Reset Checklist (Optimistic UI update)
  const handleReset = async (systemId: string) => {
    const system = systems.find((s) => s.id === systemId);
    if (!system) return;

    // Cache original steps to revert if needed
    const originalSteps = system.steps || [];

    setResettingId(systemId);
    // Optimistic Update
    setSystems((prev) =>
      prev.map((sys) => {
        if (sys.id !== systemId) return sys;
        return {
          ...sys,
          steps: sys.steps?.map((step) => ({ ...step, is_completed: false })),
        };
      })
    );

    const res = await resetSystem(systemId);
    setResettingId(null);

    if (res.success) {
      toast.success(`Reset "${system.name}" checklist`);
    } else {
      toast.error(res.error || "Failed to reset checklist");
      // Revert State
      setSystems((prev) =>
        prev.map((sys) => {
          if (sys.id !== systemId) return sys;
          return { ...sys, steps: originalSteps };
        })
      );
    }
  };

  // Delete System
  const handleDelete = async (systemId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    setDeletingId(systemId);
    const res = await deleteSystem(systemId, name);
    setDeletingId(null);

    if (res.success) {
      toast.success(`Deleted system "${name}"`);
      setSystems((prev) => prev.filter((s) => s.id !== systemId));
    } else {
      toast.error(res.error || "Failed to delete system");
    }
  };

  // Create System Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error("System name is required");
      return;
    }

    setSubmitting(true);
    const filteredSteps = newSteps.filter((s) => s.trim().length > 0);
    const res = await createSystem(newName, newDesc, filteredSteps);
    setSubmitting(false);

    if (res.success && res.system) {
      toast.success(`System "${newName}" created successfully!`);
      
      // Fetch fresh steps structure & append
      const newSys: System = {
        ...res.system,
        steps: filteredSteps.map((text, idx) => ({
          id: `temp-${idx}`,
          system_id: res.system!.id,
          text,
          is_completed: false,
          sort_order: idx,
          created_at: new Date().toISOString(),
        })),
      };

      setSystems((prev) => [newSys, ...prev]);
      setIsCreateOpen(false);
      setNewName("");
      setNewDesc("");
      setNewSteps([""]);
    } else {
      toast.error(res.error || "Failed to create system");
    }
  };

  // Edit Modal triggers
  const openEditModal = (sys: System) => {
    setEditingSystem(sys);
    setEditName(sys.name);
    setEditDesc(sys.description || "");
    setEditSteps(sys.steps?.map((s) => ({ id: s.id, text: s.text, is_completed: s.is_completed })) || []);
    setIsEditOpen(true);
  };

  // Edit System Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSystem) return;
    if (!editName.trim()) {
      toast.error("System name is required");
      return;
    }

    setSubmitting(true);
    const filteredSteps = editSteps.filter((s) => s.text.trim().length > 0);
    const res = await updateSystem(editingSystem.id, editName, editDesc, filteredSteps);
    setSubmitting(false);

    if (res.success) {
      toast.success(`System "${editName}" updated successfully!`);
      // Update local state by re-mapping
      setSystems((prev) =>
        prev.map((sys) => {
          if (sys.id !== editingSystem.id) return sys;
          return {
            ...sys,
            name: editName.trim(),
            description: editDesc.trim() || null,
            steps: filteredSteps.map((step, idx) => ({
              id: step.id || `temp-${idx}`,
              system_id: sys.id,
              text: step.text,
              is_completed: step.is_completed ?? false,
              sort_order: idx,
              created_at: new Date().toISOString(),
            })),
          };
        })
      );
      setIsEditOpen(false);
      setEditingSystem(null);
    } else {
      toast.error(res.error || "Failed to update system");
    }
  };

  // Apply template helper
  const applyTemplate = (tpl: typeof SYSTEM_TEMPLATES[0]) => {
    setNewName(tpl.name);
    setNewDesc(tpl.description);
    setNewSteps([...tpl.steps]);
    toast.success(`Applied template: ${tpl.name}`);
  };

  // Add step field inside Create Modal
  const addCreateStepField = () => {
    setNewSteps((prev) => [...prev, ""]);
  };

  // Remove step field inside Create Modal
  const removeCreateStepField = (index: number) => {
    if (newSteps.length === 1) {
      setNewSteps([""]);
    } else {
      setNewSteps((prev) => prev.filter((_, idx) => idx !== index));
    }
  };

  // Add step field inside Edit Modal
  const addEditStepField = () => {
    setEditSteps((prev) => [...prev, { text: "", is_completed: false }]);
  };

  // Remove step field inside Edit Modal
  const removeEditStepField = (index: number) => {
    if (editSteps.length === 1) {
      setEditSteps([{ text: "", is_completed: false }]);
    } else {
      setEditSteps((prev) => prev.filter((_, idx) => idx !== index));
    }
  };

  // Handle Enter key inside step input to insert a new step and focus it
  const handleStepKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
    isEdit: boolean
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (isEdit) {
        const updated = [...editSteps];
        updated.splice(index + 1, 0, { text: "", is_completed: false });
        setEditSteps(updated);
        setTimeout(() => {
          const inputs = document.querySelectorAll('[data-step-input="edit"]');
          (inputs[index + 1] as HTMLInputElement)?.focus();
        }, 0);
      } else {
        const updated = [...newSteps];
        updated.splice(index + 1, 0, "");
        setNewSteps(updated);
        setTimeout(() => {
          const inputs = document.querySelectorAll('[data-step-input="new"]');
          (inputs[index + 1] as HTMLInputElement)?.focus();
        }, 0);
      }
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <ClipboardList className="size-6 text-primary" />
            <span>Systems</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Repeatable checklists for standard operating procedures, recipes, and setup guides.
          </p>
        </div>

        <Button
          onClick={() => setIsCreateOpen(true)}
          className="gap-2 rounded-none text-xs font-semibold"
        >
          <Plus className="size-4" />
          <span>New System</span>
        </Button>
      </div>

      {/* Toolbar (Search & Quick Templates if not empty) */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
          <Input
            placeholder="Search systems by name or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10 rounded-none"
          />
        </div>

        {systems.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <BookOpen className="size-3.5" /> Quick Templates:
            </span>
            {SYSTEM_TEMPLATES.map((tpl, i) => (
              <Button
                key={i}
                variant="outline"
                size="sm"
                onClick={() => {
                  applyTemplate(tpl);
                  setIsCreateOpen(true);
                }}
                className="text-[11px] h-7 rounded-none px-2 border-dashed border-primary/45 hover:border-primary/80"
              >
                {tpl.name.split(" ")[0]} {tpl.name.replace(/[^a-zA-Z0-9 ]/g, "").split(" ").slice(1, 3).join(" ")}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Systems Grid */}
      {filteredSystems.length === 0 ? (
        <Empty className="py-20 border rounded-none bg-card/40">
          <div className="flex flex-col items-center text-center gap-3 max-w-md">
            <div className="p-3.5 rounded-none bg-muted text-muted-foreground mb-1">
              <ClipboardList className="size-7" />
            </div>
            <h3 className="font-semibold text-lg text-foreground">
              {searchQuery ? "No systems match your search" : "No systems created yet"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {searchQuery
                ? "Try adjusting your search terms or filters to find what you are looking for."
                : "Create repeatable SOPs and checklists (like recipes or coding configurations) that you can execute and reset anytime."}
            </p>

            {!searchQuery && (
              <div className="flex flex-col gap-4 mt-4 w-full">
                <div className="text-xs font-semibold text-muted-foreground flex items-center justify-center gap-1.5">
                  <PlusCircle className="size-3.5" /> Start with a pre-made system:
                </div>
                <div className="grid grid-cols-1 gap-2 w-full">
                  {SYSTEM_TEMPLATES.map((tpl, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        applyTemplate(tpl);
                        setIsCreateOpen(true);
                      }}
                      className="p-3 rounded-none border text-left bg-card hover:bg-muted/30 hover:border-primary/40 transition-colors flex flex-col gap-1 w-full"
                    >
                      <span className="text-xs font-bold text-foreground">{tpl.name}</span>
                      <span className="text-[10px] text-muted-foreground leading-normal">
                        {tpl.description}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="text-xs text-muted-foreground">or</div>
                <Button
                  onClick={() => setIsCreateOpen(true)}
                  className="rounded-none w-full text-xs font-semibold"
                >
                  <Plus className="size-4 mr-1.5" /> Create custom system from scratch
                </Button>
              </div>
            )}
          </div>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSystems.map((system) => {
            const totalSteps = system.steps?.length || 0;
            const completedSteps = system.steps?.filter((s) => s.is_completed).length || 0;
            const progressPercent = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;

            return (
              <Card
                key={system.id}
                className={cn(
                  "rounded-none border bg-card/60 flex flex-col justify-between overflow-hidden transition-all duration-200 hover:shadow-md hover:border-primary/20",
                  completedSteps === totalSteps && totalSteps > 0 && "bg-card/45 border-emerald-500/10"
                )}
              >
                <div className="p-5 flex-1 flex flex-col gap-4">
                  {/* Card Header */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-bold text-foreground line-clamp-1">
                        {system.name}
                      </h2>
                      {totalSteps > 0 && (
                        <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-none bg-muted font-bold text-muted-foreground shrink-0">
                          {completedSteps}/{totalSteps} Done
                        </span>
                      )}
                    </div>
                    {system.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {system.description}
                      </p>
                    )}

                    {/* Progress Bar */}
                    {totalSteps > 0 && (
                      <div className="w-full bg-muted/60 h-1 rounded-none overflow-hidden mt-2">
                        <div
                          className={cn(
                            "h-full transition-all duration-300",
                            completedSteps === totalSteps ? "bg-emerald-500" : "bg-primary"
                          )}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Checklist Items */}
                  {totalSteps === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-xs text-muted-foreground border border-dashed border-border/60 rounded-none">
                      <HelpCircle className="size-4 text-muted-foreground/60 mb-1" />
                      <span>No steps in this system yet.</span>
                      <button
                        onClick={() => openEditModal(system)}
                        className="text-primary hover:underline font-semibold mt-1"
                      >
                        Add steps
                      </button>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
                      {system.steps?.map((step) => (
                        <div
                          key={step.id}
                          className="flex items-start gap-2.5 p-1 hover:bg-muted/20 rounded-none group"
                        >
                          <Checkbox
                            id={step.id}
                            checked={step.is_completed}
                            onCheckedChange={(checked) =>
                              handleToggle(step.id, system.id, !!checked)
                            }
                            className="mt-0.5"
                          />
                          <label
                            htmlFor={step.id}
                            className={cn(
                              "text-xs leading-normal select-none cursor-pointer text-foreground break-words flex-1",
                              step.is_completed && "line-through text-muted-foreground/75"
                            )}
                          >
                            {step.text}
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Footer actions */}
                <CardFooter className="px-5 py-3 border-t bg-muted/20 border-border/40 flex justify-between items-center shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resettingId === system.id || totalSteps === 0}
                    onClick={() => handleReset(system.id)}
                    className="h-8 text-xs font-semibold rounded-none gap-1.5 px-2.5 border-border/80 hover:bg-background"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Reset</span>
                  </Button>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditModal(system)}
                      className="size-8 text-muted-foreground hover:text-foreground rounded-none"
                      title="Edit System"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={deletingId === system.id}
                      onClick={() => handleDelete(system.id, system.name)}
                      className="size-8 text-muted-foreground hover:text-destructive rounded-none"
                      title="Delete System"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE SYSTEM DIALOG */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-xl p-6 rounded-none max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="size-5 text-primary" />
              <span>Create New System</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Define a name, description, and list of repeatable items. Hit Enter in a step input to quickly add the next item.
            </DialogDescription>
          </DialogHeader>

          {/* Quick templates within creation dialog */}
          <div className="p-3 bg-muted/30 border border-border/50 rounded-none mb-4">
            <span className="text-[11px] font-semibold text-muted-foreground block mb-2">
              Autofill template:
            </span>
            <div className="flex flex-wrap gap-2">
              {SYSTEM_TEMPLATES.map((tpl, i) => (
                <Button
                  key={i}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyTemplate(tpl)}
                  className="text-[10px] h-6 px-2 rounded-none hover:bg-background"
                >
                  {tpl.name}
                </Button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="system-name">System Name</FieldLabel>
                <Input
                  id="system-name"
                  placeholder="e.g. Server Deployment Checklist, Morning Workout Routine"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  disabled={submitting}
                  className="rounded-none"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="system-desc">Description (Optional)</FieldLabel>
                <Textarea
                  id="system-desc"
                  placeholder="Explain when and why this system is executed..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  disabled={submitting}
                  className="min-h-16 rounded-none resize-y"
                />
              </Field>

              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-foreground flex items-center justify-between">
                  <span>Checklist Steps</span>
                  <span className="text-[10px] text-muted-foreground font-normal">
                    Press [Enter] for new line
                  </span>
                </span>
                <div className="flex flex-col gap-2">
                  {newSteps.map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-foreground font-mono w-5 text-right shrink-0">
                        {idx + 1}.
                      </span>
                      <Input
                        data-step-input="new"
                        placeholder={`Step ${idx + 1} text...`}
                        value={step}
                        onChange={(e) => {
                          const updated = [...newSteps];
                          updated[idx] = e.target.value;
                          setNewSteps(updated);
                        }}
                        onKeyDown={(e) => handleStepKeyDown(e, idx, false)}
                        disabled={submitting}
                        className="flex-1 rounded-none h-9 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeCreateStepField(idx)}
                        disabled={submitting}
                        className="size-8 rounded-none shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addCreateStepField}
                  disabled={submitting}
                  className="mt-2 text-xs font-semibold rounded-none border-dashed py-1.5 w-full flex items-center justify-center gap-1.5"
                >
                  <Plus className="size-3.5" />
                  <span>Add Step Item</span>
                </Button>
              </div>
            </FieldGroup>

            <DialogFooter className="pt-4 border-t border-border/40 mt-4 flex gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={submitting}
                onClick={() => setIsCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="font-semibold rounded-none">
                {submitting ? "Creating..." : "Create System"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT SYSTEM DIALOG */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-xl p-6 rounded-none max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-5 text-primary" />
              <span>Edit System</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Modify the name, description, or sync checklist steps. Press Enter to insert steps quickly.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="edit-system-name">System Name</FieldLabel>
                <Input
                  id="edit-system-name"
                  placeholder="e.g. Server Deployment Checklist"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  disabled={submitting}
                  className="rounded-none"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="edit-system-desc">Description (Optional)</FieldLabel>
                <Textarea
                  id="edit-system-desc"
                  placeholder="Explain when and why this system is executed..."
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  disabled={submitting}
                  className="min-h-16 rounded-none resize-y"
                />
              </Field>

              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-foreground flex items-center justify-between">
                  <span>Checklist Steps</span>
                  <span className="text-[10px] text-muted-foreground font-normal">
                    Press [Enter] for new line
                  </span>
                </span>
                <div className="flex flex-col gap-2">
                  {editSteps.map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-foreground font-mono w-5 text-right shrink-0">
                        {idx + 1}.
                      </span>
                      <Input
                        data-step-input="edit"
                        placeholder={`Step ${idx + 1} text...`}
                        value={step.text}
                        onChange={(e) => {
                          const updated = [...editSteps];
                          updated[idx] = { ...updated[idx], text: e.target.value };
                          setEditSteps(updated);
                        }}
                        onKeyDown={(e) => handleStepKeyDown(e, idx, true)}
                        disabled={submitting}
                        className="flex-1 rounded-none h-9 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeEditStepField(idx)}
                        disabled={submitting}
                        className="size-8 rounded-none shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addEditStepField}
                  disabled={submitting}
                  className="mt-2 text-xs font-semibold rounded-none border-dashed py-1.5 w-full flex items-center justify-center gap-1.5"
                >
                  <Plus className="size-3.5" />
                  <span>Add Step Item</span>
                </Button>
              </div>
            </FieldGroup>

            <DialogFooter className="pt-4 border-t border-border/40 mt-4 flex gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={submitting}
                onClick={() => {
                  setIsEditOpen(false);
                  setEditingSystem(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="font-semibold rounded-none">
                {submitting ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
