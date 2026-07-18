"use client";

import { useState, useTransition } from "react";
import { Plus, Sparkles, BookOpen, Video, FileText, Link as LinkIcon, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { createLearningResource, autoScheduleCourse } from "@/app/(app)/learning/actions";
import type { TimeBlockEnum } from "@/lib/supabase/types";

export function AddLearningModal() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [type, setType] = useState<"playlist" | "course" | "paper" | "pdf" | "article" | "book" | "other">("playlist");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [totalUnits, setTotalUnits] = useState("");
  const [totalHours, setTotalHours] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [timeBlock, setTimeBlock] = useState<TimeBlockEnum>("afternoon");
  const [transcriptBreakdown, setTranscriptBreakdown] = useState("");
  const [autoSchedule, setAutoSchedule] = useState(true);

  function resetForm() {
    setTitle("");
    setType("playlist");
    setUrl("");
    setDescription("");
    setTotalUnits("");
    setTotalHours("");
    setTargetDate("");
    setTimeBlock("afternoon");
    setTranscriptBreakdown("");
    setAutoSchedule(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please provide a title");
      return;
    }

    startTransition(async () => {
      try {
        // Parse transcript breakdown if provided (format: "1: Title (15 min)" or "Title - 20m")
        const parsedUnits: { unit_number: number; title: string; duration_minutes?: number }[] = [];
        if (transcriptBreakdown.trim()) {
          const lines = transcriptBreakdown.split("\n");
          let num = 1;
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            // Extract duration like (15 min), [20m], 15m
            let duration: number | undefined;
            const durationMatch = trimmed.match(/[\(\[]?(\d+)\s*(?:min|m|mins|minutes)[\)\]]?/i);
            if (durationMatch) {
              duration = parseInt(durationMatch[1], 10);
            }

            // Remove unit number prefix like "1. ", "Video 2: " and duration suffix
            let cleanTitle = trimmed
              .replace(/^(?:video|unit|chapter|part)?\s*\d+[\.\:\-\s]+/i, "")
              .replace(/[\(\[]?\d+\s*(?:min|m|mins|minutes)[\)\]]?/i, "")
              .replace(/[\-\|]+$/, "")
              .trim();

            if (!cleanTitle) cleanTitle = `Unit ${num}`;

            parsedUnits.push({
              unit_number: num++,
              title: cleanTitle,
              duration_minutes: duration,
            });
          }
        }

        const count = parsedUnits.length > 0 ? parsedUnits.length : parseInt(totalUnits, 10) || 0;
        const totalMin = parseFloat(totalHours) ? Math.round(parseFloat(totalHours) * 60) : 0;

        // If no units were parsed but totalUnits > 0, generate placeholders
        if (parsedUnits.length === 0 && count > 0) {
          const avgDuration = totalMin > 0 ? Math.round(totalMin / count) : undefined;
          for (let i = 1; i <= count; i++) {
            parsedUnits.push({
              unit_number: i,
              title: type === "playlist" ? `Video ${i}` : type === "paper" || type === "pdf" ? `Section ${i}` : `Unit ${i}`,
              duration_minutes: avgDuration,
            });
          }
        }

        const resource = await createLearningResource({
          title: title.trim(),
          type,
          url: url.trim() || undefined,
          description: description.trim() || undefined,
          totalUnits: count,
          totalMinutes: totalMin,
          targetDate: targetDate || undefined,
          preferredTimeBlock: timeBlock,
          units: parsedUnits,
        });

        if (autoSchedule && parsedUnits.length > 0) {
          const res = await autoScheduleCourse(resource.id);
          toast.success(`Added "${resource.title}" and auto-scheduled ${res.scheduledCount} units into Daily Flow!`);
        } else {
          toast.success(`Added learning resource "${resource.title}"!`);
        }

        resetForm();
        setOpen(false);
      } catch (err: any) {
        toast.error(err.message || "Failed to add learning resource");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-medium" />}>
        <Plus className="w-4 h-4" />
        <span>Add Learning Goal</span>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Sparkles className="w-5 h-5 text-yellow-500" />
            Add New Learning Goal or Playlist
          </DialogTitle>
          <DialogDescription>
            Add a course link, YouTube playlist, or research paper. Orbit can track lengths and automatically schedule video units into your Daily Flow.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 flex flex-col gap-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="e.g. Next.js 15 & React Complete Guide"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="type">Resource Type</Label>
              <Select value={type} onValueChange={(val: any) => setType(val)}>
                <SelectTrigger id="type">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="playlist">YouTube Playlist</SelectItem>
                  <SelectItem value="course">Online Course</SelectItem>
                  <SelectItem value="paper">Research Paper</SelectItem>
                  <SelectItem value="pdf">PDF Link</SelectItem>
                  <SelectItem value="book">Book</SelectItem>
                  <SelectItem value="article">Article</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="url" className="flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-muted-foreground" />
              Course or Playlist URL
            </Label>
            <Input
              id="url"
              type="url"
              placeholder="https://youtube.com/playlist?list=... or course URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-muted/40 p-3.5 rounded-none border border-border/60">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="totalUnits" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                How many videos / units?
              </Label>
              <Input
                id="totalUnits"
                type="number"
                min="1"
                placeholder="e.g. 15 videos"
                value={totalUnits}
                onChange={(e) => setTotalUnits(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="totalHours" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total course length (Hours)
              </Label>
              <Input
                id="totalHours"
                type="number"
                step="0.1"
                min="0"
                placeholder="e.g. 5.5 hours"
                value={totalHours}
                onChange={(e) => setTotalHours(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="targetDate" className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                Target Completion Deadline
              </Label>
              <Input
                id="targetDate"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="timeBlock">Preferred Study Block</Label>
              <Select value={timeBlock} onValueChange={(val: any) => setTimeBlock(val)}>
                <SelectTrigger id="timeBlock">
                  <SelectValue placeholder="Select block" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="morning">Morning Block</SelectItem>
                  <SelectItem value="afternoon">Afternoon Block</SelectItem>
                  <SelectItem value="evening">Evening Block</SelectItem>
                  <SelectItem value="night">Night Block</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="transcript" className="flex items-center justify-between">
              <span>Paste Video Breakdown / Transcripts (Optional)</span>
              <span className="text-xs font-normal text-muted-foreground">One per line, e.g. "Video 1: Intro (12 min)"</span>
            </Label>
            <Textarea
              id="transcript"
              placeholder={`1: Introduction to Architecture (15 min)\n2: Setting up Supabase & Tailwind (24 min)\n3: Building AI Tool Handlers (18 min)`}
              rows={4}
              value={transcriptBreakdown}
              onChange={(e) => setTranscriptBreakdown(e.target.value)}
              className="font-mono text-xs"
            />
          </div>

          <div className="flex items-center gap-2 p-3 rounded-none bg-accent/20 border border-accent/40 mt-1">
            <input
              type="checkbox"
              id="autoSchedule"
              checked={autoSchedule}
              onChange={(e) => setAutoSchedule(e.target.checked)}
              className="w-4 h-4 rounded border-primary text-primary focus:ring-primary"
            />
            <Label htmlFor="autoSchedule" className="text-sm font-medium cursor-pointer">
              Automatically distribute and schedule individual video units into my Daily Flow
            </Label>
          </div>

          <DialogFooter className="mt-4 gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="gap-1.5">
              {isPending ? "Adding & Scheduling..." : "Save Learning Goal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
