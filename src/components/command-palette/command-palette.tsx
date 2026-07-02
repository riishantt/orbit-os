"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Search,
  Plus,
  Sparkles,
  CheckCircle2,
  ListTodo,
  Flame,
  FileText,
  FolderTree,
  ArrowRight,
  Undo2,
  Mic,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  searchEverything,
  processQuickCapture,
  undoQuickCapture,
} from "@/app/(app)/ai/actions";
import { useVoiceInput } from "@/hooks/use-voice-input";

const FILTER_CHIPS = [
  { id: "all", label: "All" },
  { id: "tasks", label: "Tasks" },
  { id: "habits", label: "Habits" },
  { id: "notes", label: "Notes" },
  { id: "projects", label: "Projects" },
];

export function GlobalCommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const { isRecording, toggleVoice } = useVoiceInput((transcribed) => {
    setQuery((prev) => (prev ? `${prev} ${transcribed}` : transcribed));
  });

  // Listen for Cmd/Ctrl+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Live search effect
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchEverything(query, filter);
        setResults(res);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, filter]);

  const handleQuickCapture = async () => {
    if (!query.trim() || capturing) return;
    setCapturing(true);
    try {
      const res = await processQuickCapture(query);
      if (res.success && res.taskId) {
        toast("Quick captured to Daily Flow!", {
          description: `"${res.taskName}"`,
          action: {
            label: "Undo",
            onClick: () => undoQuickCapture(res.taskId!),
          },
        });
        setOpen(false);
        setQuery("");
      } else {
        toast.error(res.error || "Failed to capture task");
      }
    } catch {
      toast.error("Error running quick capture");
    } finally {
      setCapturing(false);
    }
  };

  return (
    <>
      {/* Header Trigger */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="hidden md:flex items-center gap-2 h-8 px-3 text-xs text-muted-foreground bg-muted/40 border-muted hover:bg-muted/80"
      >
        <Search className="size-3.5 text-primary" />
        <span>Search or Quick Capture...</span>
        <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground ml-4">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>

      {/* Floating Action Button (+) for mobile & global thumb reach (§3) */}
      <button
        type="button"
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
        aria-label="Quick Capture"
        className="fixed bottom-6 right-6 z-50 flex items-center justify-center size-14 rounded-full bg-primary text-primary-foreground shadow-xl transition-transform hover:scale-105 active:scale-95 focus:outline-none focus:ring-4 focus:ring-primary/30 md:hidden"
      >
        <Plus className="size-6 stroke-[2.5]" />
      </button>

      {/* Unified Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl p-0 overflow-hidden rounded-2xl gap-0 border bg-card">
          <DialogHeader className="p-4 pb-2 border-b">
            <DialogTitle className="sr-only">Command Palette & Quick Capture</DialogTitle>
            <div className="flex items-center gap-3">
              <Search className="size-5 text-muted-foreground shrink-0" />
              <Input
                placeholder="Search Orbit or type to capture (e.g. 'Read Chapter 4 tonight high priority')..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (results.length === 0 || e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    handleQuickCapture();
                  }
                }}
                className="border-0 shadow-none focus-visible:ring-0 px-0 h-9 text-base bg-transparent"
              />
              <Button
                type="button"
                size="sm"
                variant={isRecording ? "destructive" : "ghost"}
                className={cn(
                  "size-8 p-0 rounded-full transition-all",
                  isRecording ? "animate-pulse ring-2 ring-destructive/50" : "text-muted-foreground hover:text-foreground"
                )}
                onClick={toggleVoice}
                title="Speak command"
              >
                <Mic className="size-4" />
              </Button>
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1.5 pt-2.5 pb-1 overflow-x-auto">
              {FILTER_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap",
                    filter === chip.id
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted"
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </DialogHeader>

          {/* Results or Quick Capture Prompt */}
          <div className="max-h-80 overflow-y-auto p-2">
            {loading ? (
              <div className="py-8 text-center text-xs text-muted-foreground">Searching your system...</div>
            ) : results.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase px-2 py-1">
                  Matching Results
                </span>
                {results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      router.push(item.url);
                    }}
                    className="flex items-center justify-between w-full p-2.5 rounded-xl hover:bg-muted/60 text-left transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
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
                  </button>
                ))}
              </div>
            ) : query.trim() ? (
              <div className="flex flex-col items-center justify-center p-6 text-center gap-3">
                <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <Sparkles className="size-5" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-foreground">Quick Capture to Daily Flow</span>
                  <span className="text-xs text-muted-foreground max-w-sm">
                    Press <kbd className="px-1 py-0.5 rounded bg-muted font-mono text-[10px]">Enter</kbd> or click below to AI-parse and schedule &quot;{query}&quot;.
                  </span>
                </div>
                <Button
                  onClick={handleQuickCapture}
                  disabled={capturing}
                  className="mt-1 gap-2 rounded-xl"
                >
                  <Plus className="size-4" />
                  <span>{capturing ? "Capturing..." : "Capture Immediately"}</span>
                </Button>
              </div>
            ) : (
              <div className="py-10 text-center flex flex-col items-center gap-2">
                <Sparkles className="size-6 text-muted-foreground/40" />
                <span className="text-xs text-muted-foreground">
                  Type anything to search tasks, habits, and notes — or instantly capture a new item.
                </span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
