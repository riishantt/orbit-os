"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  Search,
  Plus,
  Mic,
  ListTodo,
  Flame,
  FileText,
  ArrowRight,
  Sparkles,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  searchEverything,
  processQuickCapture,
  undoQuickCapture,
  processAIChatMessage,
  executePlanSteps,
  parseTaskDraftFromText,
  tryResolveVoiceTaskCommand,
} from "@/app/(app)/ai/actions";
import { saveUncategorizedToNotes } from "@/app/(app)/notes/actions";
import { useVoiceInput } from "@/hooks/use-voice-input";
import { AddTaskModal, type AddTaskDraft } from "@/components/tasks/add-task-modal";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";

const SEARCH_FILTER_CHIPS = [
  { id: "all", label: "All" },
  { id: "tasks", label: "Tasks" },
  { id: "habits", label: "Habits" },
  { id: "notes", label: "Context" },
  { id: "projects", label: "Projects" },
  { id: "courses", label: "Courses" },
  { id: "goals", label: "Goals" },
  { id: "reviews", label: "Reviews" },
  { id: "ai_memory", label: "AI Memory" },
  { id: "archives", label: "Archives" },
];

function isLowConfidenceTask(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 3) return true;
  const lower = trimmed.toLowerCase();
  // If explicitly marked as note/idea/remember/thought/context
  if (/^(note|idea|remember|thought|context|journal|log)[:\s]/i.test(lower)) return true;
  // If it's a question
  if (trimmed.endsWith("?")) return true;
  // Check if it looks like an actionable task (has common task verbs or time/priority indicators)
  const hasTimeOrPriority = /(morning|afternoon|evening|night|today|tomorrow|high|medium|low|priority|urgent|pm|am|\d{1,2}:\d{2}|min|hour|before|remind|reminder)/i.test(lower);
  const hasActionVerb = /(read|write|do|finish|complete|start|call|email|send|buy|check|review|study|work|make|create|prepare|update|fix|meet|schedule|organize|clean|task|habit|todo|add|new)/i.test(lower);

  // If it has neither action verb nor scheduling/priority keyword, and is short, treat as low confidence note
  if (!hasTimeOrPriority && !hasActionVerb && trimmed.split(/\s+/).length < 4) {
    return true;
  }
  return false;
}

function isCategoryCommand(lower: string): boolean {
  // Requires the category/project/list noun within 2 words of the verb, so
  // it only fires for genuine "create a category X" phrasing. A plain
  // substring check here (lower.includes("subcategory")) used to also match
  // "add a task in the sub-subcategory..." — "sub-subcategory" literally
  // contains "subcategory" as a substring — misrouting every task-creation
  // voice command that names a sub-subcategory into category-creation
  // handling instead of ever reaching the task parser.
  return /\b(?:create|add|make|start|new)\s+(?:\S+\s+){0,2}?(?:sub-?\s*category|categor(?:y|ies)|project|list)\b/i.test(lower);
}

export function GlobalCommandPalette({ categories }: { categories: CategoryTreeItem[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const isAiPage = pathname === "/ai" || pathname?.startsWith("/ai/");

  // Search Dialog State
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState("all");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Capture Dialog State
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureText, setCaptureText] = useState("");
  const [capturing, setCapturing] = useState(false);

  // Voice-capture review modal (pre-filled Add Task modal, Approve = Save / Decline = Cancel).
  // voiceDraftKey forces a remount on each new draft so the modal's internal
  // form state re-seeds from initialValues instead of needing a sync effect.
  const [voiceDraftOpen, setVoiceDraftOpen] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState<AddTaskDraft | undefined>(undefined);
  const [voiceDraftKey, setVoiceDraftKey] = useState(0);

  const submitCapture = async (text: string) => {
    if (!text.trim() || capturing) return;
    setCapturing(true);
    try {
      const lower = text.toLowerCase();

      if (isCategoryCommand(lower)) {
        const plan = await processAIChatMessage(text, []);
        if (plan.executionPlan && plan.executionPlan.every((step) => step.tier === "structural")) {
          await executePlanSteps(plan.executionPlan);
          toast.success("Orbit system updated from voice command.");
          setCaptureOpen(false);
          setCaptureText("");
          router.refresh();
          return;
        }
      }

      if (isLowConfidenceTask(text)) {
        const res = await saveUncategorizedToNotes(text);
        if (res.success) {
          toast("Couldn't categorize — saved to Notes for review");
          setCaptureOpen(false);
          setCaptureText("");
        } else {
          toast.error("Failed to save to Notes");
        }
        return;
      }

      const res = await processQuickCapture(text);
      if (res.success && res.taskId) {
        toast("Quick captured to Daily Flow!", {
          description: `"${res.taskName || text}"`,
          action: {
            label: "Undo",
            onClick: () => undoQuickCapture(res.taskId!),
          },
        });
        setCaptureOpen(false);
        setCaptureText("");
      } else {
        // Fallback to notes if processQuickCapture returned unsuccessful or error
        const noteRes = await saveUncategorizedToNotes(text);
        if (noteRes.success) {
          toast("Couldn't categorize — saved to Notes for review");
          setCaptureOpen(false);
          setCaptureText("");
        } else {
          toast.error("Failed to capture task or save to Notes");
        }
      }
    } catch {
      toast.error("Error capturing item");
    } finally {
      setCapturing(false);
    }
  };

  // Voice transcripts get a review step before anything is written: category
  // (and similar structural) commands are low-risk and reversible so they
  // still execute immediately, but anything that looks like a task opens the
  // Add Task modal pre-filled for the user to approve (Save), edit, or
  // decline (Cancel) — since voice transcription can mishear things and the
  // user is often away from the keyboard when using it.
  const handleVoiceTranscript = async (text: string) => {
    if (!text.trim() || capturing) return;
    setCapturing(true);
    try {
      const lower = text.toLowerCase();

      const taskCommand = await tryResolveVoiceTaskCommand(text);
      if (taskCommand) {
        if (taskCommand.status === "done") {
          toast.success(`Voice command applied to "${taskCommand.taskName}"`);
        } else if (taskCommand.status === "ambiguous") {
          toast.error(`Multiple tasks matched — say more of the task name (matched: ${taskCommand.matches.slice(0, 3).join(", ")})`);
        } else {
          toast.error("Couldn't find a matching task for that voice command");
        }
        return;
      }

      if (isCategoryCommand(lower)) {
        const plan = await processAIChatMessage(text, []);
        if (plan.executionPlan && plan.executionPlan.every((step) => step.tier === "structural")) {
          await executePlanSteps(plan.executionPlan);
          toast.success(`Created from voice: "${text}"`);
          router.refresh();
          return;
        }
      }

      if (isLowConfidenceTask(text)) {
        const res = await saveUncategorizedToNotes(text);
        toast(res.success ? "Couldn't turn that into a task — saved to Notes for review" : "Failed to save to Notes");
        return;
      }

      const draft = await parseTaskDraftFromText(text);
      setVoiceDraft(draft);
      setVoiceDraftKey((k) => k + 1);
      setVoiceDraftOpen(true);
    } catch {
      toast.error("Error processing voice capture");
    } finally {
      setCapturing(false);
    }
  };

  // Standalone Voice Hook
  const { isRecording, toggleVoice, cancelRecording } = useVoiceInput(handleVoiceTranscript);

  // Listen for Cmd/Ctrl+K keyboard shortcut -> Search-only mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Live search effect
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await searchEverything(searchQuery, searchFilter);
        setSearchResults(res);
      } finally {
        setSearchLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, searchFilter]);

  return (
    <>
      {/* Header Search Trigger - Desktop */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setSearchQuery("");
          setSearchOpen(true);
        }}
        className="hidden md:flex items-center gap-2 h-8 px-3 text-xs text-muted-foreground bg-muted/40 border-muted hover:bg-muted/80"
      >
        <Search className="size-3.5 text-primary" />
        <span>Search Orbit...</span>
        <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground ml-4">
          <span className="text-xs">⌘</span><span className="text-xs">K</span>
        </kbd>
      </Button>

      {/* Header Search Trigger - Mobile */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => {
          setSearchQuery("");
          setSearchOpen(true);
        }}
        aria-label="Search Orbit"
        className="md:hidden size-9 rounded-none text-muted-foreground hover:text-foreground"
      >
        <Search className="size-5" />
      </Button>

      {/* Floating Action Buttons (+ Capture and Standalone Voice) */}
      {!isAiPage && (
        <>
          {/* Standalone Voice Button */}
          <div className="fixed bottom-22 right-6 z-50 flex items-center gap-2.5">
            {isRecording && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-none bg-destructive text-destructive-foreground text-xs font-semibold shadow-lg animate-in fade-in slide-in-from-right-2">
                <span className="size-2 rounded-none bg-white animate-ping" />
                <span>Listening... Tap mic to transcribe</span>
                <button
                  type="button"
                  onClick={cancelRecording}
                  aria-label="Cancel transcription"
                  title="Cancel transcription"
                  className="rounded-none p-0.5 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
            {capturing && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-none bg-primary text-primary-foreground text-xs font-semibold shadow-lg animate-in fade-in slide-in-from-right-2">
                <Sparkles className="size-3.5 animate-spin" />
                <span>Capturing...</span>
              </div>
            )}
            <Button
              type="button"
              onClick={toggleVoice}
              aria-label={isRecording ? "Stop voice recording" : "Start voice capture"}
              title="Voice Quick Capture"
              size="icon"
              className={cn(
                "size-12 rounded-none shadow-xl transition-all duration-200 focus-visible:ring-4",
                isRecording
                  ? "bg-destructive text-destructive-foreground ring-destructive/40 animate-pulse scale-105 hover:bg-destructive"
                  : "bg-secondary text-secondary-foreground border border-border/60 hover:bg-secondary/80 hover:scale-105 active:scale-95 focus-visible:ring-secondary/30"
              )}
            >
              <Mic className={cn("size-5", isRecording && "animate-bounce")} />
            </Button>
          </div>

          {/* "+" Quick Capture FAB */}
          <Button
            type="button"
            onClick={() => {
              setCaptureText("");
              setCaptureOpen(true);
            }}
            aria-label="Quick Capture Task"
            title="Quick Capture Task"
            size="icon"
            className="fixed bottom-6 right-6 z-50 size-14 rounded-none shadow-xl transition-transform hover:scale-105 active:scale-95 focus-visible:ring-4 focus-visible:ring-primary/30"
          >
            <Plus className="size-6 stroke-[2.5]" />
          </Button>
        </>
      )}

      {/* 1. Search-Only Dialog */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-xl p-0 overflow-hidden rounded-none gap-0 border bg-card">
          <DialogHeader className="p-4 pb-2 border-b">
            <DialogTitle className="sr-only">Search Orbit</DialogTitle>
            <div className="flex items-center gap-3">
              <Search className="size-5 text-muted-foreground shrink-0" />
              <Input
                placeholder="Search tasks, habits, context, projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="border-0 shadow-none focus-visible:ring-0 px-0 h-9 text-base bg-transparent"
              />
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1.5 pt-2.5 pb-1 overflow-x-auto no-scrollbar">
              {SEARCH_FILTER_CHIPS.map((chip) => (
                <Button
                  key={chip.id}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearchFilter(chip.id)}
                  className={cn(
                    "h-auto px-2.5 py-1 rounded-none text-xs font-medium whitespace-nowrap",
                    searchFilter === chip.id
                      ? "bg-primary text-primary-foreground font-semibold hover:bg-primary/90"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted"
                  )}
                >
                  {chip.label}
                </Button>
              ))}
            </div>
          </DialogHeader>

          {/* Search Results */}
          <div className="max-h-80 overflow-y-auto p-2">
            {searchLoading ? (
              <div className="py-8 text-center text-xs text-muted-foreground">Searching your system...</div>
            ) : searchResults.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase px-2 py-1">
                  Matching Results
                </span>
                {searchResults.map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setSearchOpen(false);
                      router.push(item.url);
                    }}
                    className="flex items-center justify-between w-full h-auto p-2.5 rounded-none hover:bg-muted/60 text-left font-normal group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-8 rounded-none bg-primary/10 flex items-center justify-center text-primary shrink-0">
                        {item.type === "task" && <ListTodo className="size-4" />}
                        {item.type === "habit" && <Flame className="size-4 text-amber-500" />}
                        {item.type === "note" && <FileText className="size-4" />}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium truncate text-foreground">{item.title}</span>
                        <span className="text-xs text-muted-foreground truncate">{item.subtitle}</span>
                      </div>
                    </div>
                    <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </Button>
                ))}
              </div>
            ) : searchQuery.trim() ? (
              <div className="py-12 text-center flex flex-col items-center gap-1.5">
                <span className="text-sm font-medium text-foreground">No results found</span>
                <span className="text-xs text-muted-foreground max-w-sm">
                  No matching items found for &quot;{searchQuery}&quot;.
                </span>
              </div>
            ) : (
              <div className="py-10 text-center flex flex-col items-center gap-2">
                <Search className="size-6 text-muted-foreground/40" />
                <span className="text-xs text-muted-foreground">
                  Type anything to search tasks, habits, context, projects, and more.
                </span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 2. Minimal Capture Dialog */}
      <Dialog open={captureOpen} onOpenChange={setCaptureOpen}>
        <DialogContent className="max-w-md p-5 rounded-none gap-4 border bg-card">
          <DialogHeader className="p-0">
            <DialogTitle className="text-base font-semibold text-foreground">Quick Capture</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Textarea
              placeholder="What do you need to do? e.g. Read Chapter 4 tonight high priority..."
              value={captureText}
              onChange={(e) => setCaptureText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  submitCapture(captureText);
                }
              }}
              rows={4}
              className="resize-none rounded-none text-sm p-3 focus-visible:ring-primary/40"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCaptureOpen(false);
                  setCaptureText("");
                }}
                className="rounded-none px-4 text-xs font-medium"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => submitCapture(captureText)}
                disabled={capturing || !captureText.trim()}
                className="rounded-none px-5 text-xs font-semibold gap-1.5"
              >
                {capturing ? (
                  <>
                    <Sparkles className="size-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <span>Send</span>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 3. Voice-Capture Review Modal — reuses the Add Task modal, pre-filled */}
      <AddTaskModal
        key={voiceDraftKey}
        categories={categories}
        open={voiceDraftOpen}
        onOpenChange={setVoiceDraftOpen}
        initialValues={voiceDraft}
        hideTrigger
      />
    </>
  );
}
