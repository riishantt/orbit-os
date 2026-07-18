"use client";

import { useState } from "react";
import { StickyNote, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { Empty } from "@/components/ui/empty";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NoteCard } from "@/components/notes/note-card";
import { AddNoteModal } from "@/components/notes/add-note-modal";
import type { NoteItem } from "@/app/(app)/notes/actions";

interface NotesClientProps {
  initialNotes: NoteItem[];
}

type StatusFilter = "all" | "unresolved" | "sent_to_ai" | "resolved";

export function NotesClient({ initialNotes }: NotesClientProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");

  const counts = {
    all: initialNotes.length,
    unresolved: initialNotes.filter((n) => n.status === "unresolved").length,
    sent_to_ai: initialNotes.filter((n) => n.status === "sent_to_ai").length,
    resolved: initialNotes.filter((n) => n.status === "resolved").length,
  };

  const filteredNotes =
    filter === "all"
      ? initialNotes
      : initialNotes.filter((n) => n.status === filter);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <StickyNote className="size-6 text-primary" />
            <span>Notes & Clarifications</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review AI captures that need clarification or edits before scheduling into your Daily Flow.
          </p>
        </div>
        <AddNoteModal />
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/40 pb-3">
        <Button
          variant={filter === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("all")}
          className="gap-1.5 h-8 text-xs font-medium"
        >
          <span>All</span>
          <Badge
            variant={filter === "all" ? "secondary" : "outline"}
            className="px-1.5 py-0 text-[10px] h-4 min-w-4 justify-center"
          >
            {counts.all}
          </Badge>
        </Button>

        <Button
          variant={filter === "unresolved" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("unresolved")}
          className="gap-1.5 h-8 text-xs font-medium"
        >
          <Clock className="size-3.5 text-amber-500" />
          <span>Unresolved</span>
          <Badge
            variant={filter === "unresolved" ? "secondary" : "outline"}
            className="px-1.5 py-0 text-[10px] h-4 min-w-4 justify-center"
          >
            {counts.unresolved}
          </Badge>
        </Button>

        <Button
          variant={filter === "sent_to_ai" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("sent_to_ai")}
          className="gap-1.5 h-8 text-xs font-medium"
        >
          <Sparkles className="size-3.5 text-blue-500" />
          <span>Sent to AI</span>
          <Badge
            variant={filter === "sent_to_ai" ? "secondary" : "outline"}
            className="px-1.5 py-0 text-[10px] h-4 min-w-4 justify-center"
          >
            {counts.sent_to_ai}
          </Badge>
        </Button>

        <Button
          variant={filter === "resolved" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("resolved")}
          className="gap-1.5 h-8 text-xs font-medium"
        >
          <CheckCircle2 className="size-3.5 text-emerald-500" />
          <span>Resolved</span>
          <Badge
            variant={filter === "resolved" ? "secondary" : "outline"}
            className="px-1.5 py-0 text-[10px] h-4 min-w-4 justify-center"
          >
            {counts.resolved}
          </Badge>
        </Button>
      </div>

      {/* Notes List */}
      {filteredNotes.length === 0 ? (
        <Empty className="py-16 border rounded-none bg-card/40">
          <div className="flex flex-col items-center text-center gap-2 max-w-sm">
            <div className="p-3 rounded-none bg-muted text-muted-foreground mb-1">
              <StickyNote className="size-6" />
            </div>
            <h3 className="font-semibold text-lg text-foreground">
              {filter === "all" ? "No notes found" : `No ${filter.replace("_", " ")} notes`}
            </h3>
            <p className="text-sm text-muted-foreground">
              {filter === "all"
                ? "When AI quick-captures cannot be confidently categorized, they land here for your review."
                : `You don't have any notes currently marked as ${filter.replace("_", " ")}.`}
            </p>
            {filter === "all" && (
              <div className="mt-3">
                <AddNoteModal />
              </div>
            )}
          </div>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredNotes.map((note) => (
            <NoteCard key={note.id} note={note} />
          ))}
        </div>
      )}
    </div>
  );
}
