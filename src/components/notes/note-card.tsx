"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import {
  Sparkles,
  Trash2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Edit2,
  Check,
  HelpCircle,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { updateNoteContent, deleteNote, sendNoteToAI, type NoteItem } from "@/app/(app)/notes/actions";

interface NoteCardProps {
  note: NoteItem;
}

export function NoteCard({ note }: NoteCardProps) {
  const [content, setContent] = useState(note.content);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingAI, setSendingAI] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const relativeTime = (() => {
    try {
      return formatDistanceToNow(new Date(note.created_at), { addSuffix: true });
    } catch {
      return "recently";
    }
  })();

  const handleSaveEdit = async () => {
    if (!content.trim()) return;
    if (content === note.content) {
      setIsEditing(false);
      return;
    }
    setSaving(true);
    try {
      const res = await updateNoteContent(note.id, content);
      if (res.success) {
        toast.success("Note updated");
        setIsEditing(false);
      } else {
        toast.error(res.error || "Failed to update note");
      }
    } catch {
      toast.error("Error updating note");
    } finally {
      setSaving(false);
    }
  };

  const handleSendToAI = async () => {
    if (!content.trim()) return;
    setSendingAI(true);
    try {
      // If user modified text before clicking Send to AI, save it first
      if (content !== note.content) {
        await updateNoteContent(note.id, content);
      }
      toast.info("Sending to AI capture pipeline...");
      const res = await sendNoteToAI(note.id, content);
      if (res.success && res.resolved) {
        toast.success("AI resolved note into task!", {
          description: `Created: "${res.taskName}"`,
        });
      } else if (!res.success && res.question) {
        toast.warning("AI needs more details", {
          description: res.question,
        });
      }
    } catch {
      toast.error("Failed to process note with AI");
    } finally {
      setSendingAI(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await deleteNote(note.id, note.content);
      if (res.success) {
        toast.success("Moved note to Trash");
      } else {
        toast.error(res.error || "Failed to delete note");
        setDeleting(false);
      }
    } catch {
      toast.error("Error deleting note");
      setDeleting(false);
    }
  };

  const renderStatusBadge = () => {
    if (note.status === "resolved") {
      return (
        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium">
          Resolved
        </Badge>
      );
    }
    if (note.status === "sent_to_ai") {
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 font-medium">
          Sent to AI
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-medium">
        Unresolved
      </Badge>
    );
  };

  return (
    <Card className="flex flex-col gap-3 p-4 md:p-5 transition-all hover:shadow-md border border-border/60 bg-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {renderStatusBadge()}
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3" />
            {relativeTime}
          </span>
          {note.source === "manual" && (
            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
              Manual
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-foreground"
            onClick={handleDelete}
            disabled={deleting || sendingAI}
            title="Delete note"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      <div className="mt-1">
        {isEditing ? (
          <div className="flex flex-col gap-2">
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              className="resize-y text-sm font-normal focus-visible:ring-1"
              placeholder="Enter note content..."
              autoFocus
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setContent(note.content);
                  setIsEditing(false);
                }}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveEdit} disabled={saving || !content.trim()}>
                {saving ? (
                  <>
                    <Loader2 className="size-3.5 mr-1.5 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Check className="size-3.5 mr-1.5" /> Save Edits
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div
            onClick={() => setIsEditing(true)}
            className="group cursor-pointer rounded-none p-2 -mx-2 hover:bg-muted/50 transition-colors"
            title="Click to edit content"
          >
            <p className="text-sm md:text-base leading-relaxed text-foreground whitespace-pre-wrap font-normal">
              {content}
            </p>
            <div className="mt-1 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-xs text-muted-foreground">
              <Edit2 className="size-3" /> Click to edit inline
            </div>
          </div>
        )}
      </div>

      {/* AI Clarification Question Box */}
      {note.status === "unresolved" && note.ai_question && (
        <div className="p-3 rounded-none bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-sm flex flex-col gap-1">
          <div className="font-semibold flex items-center gap-1.5 text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <HelpCircle className="size-3.5 shrink-0" /> AI Question / Clarification Needed
          </div>
          <p className="text-sm leading-relaxed">{note.ai_question}</p>
        </div>
      )}

      {/* Resolved Entity Reference Box */}
      {note.status === "resolved" && note.resolved_entity_name && (
        <div className="p-3 rounded-none bg-emerald-500/10 border border-emerald-500/30 text-emerald-900 dark:text-emerald-200 text-sm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">
              Created {note.resolved_entity_type || "task"}:{" "}
              <strong className="font-semibold">{note.resolved_entity_name}</strong>
            </span>
          </div>
          <Link
            href={note.resolved_entity_type === "habit" ? "/habits" : "/tasks"}
            className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline"
          >
            View <ExternalLink className="size-3" />
          </Link>
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-end pt-2 border-t border-border/40 mt-1">
        <Button
          size="sm"
          variant={note.status === "resolved" ? "outline" : "default"}
          onClick={handleSendToAI}
          disabled={sendingAI || deleting || !content.trim()}
          className="gap-1.5 font-medium shadow-sm"
        >
          {sendingAI ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>Processing...</span>
            </>
          ) : (
            <>
              <Sparkles className="size-3.5 text-amber-300" />
              <span>{note.status === "resolved" ? "Resend to AI" : "Send to AI"}</span>
            </>
          )}
        </Button>
      </div>
    </Card>
  );
}
