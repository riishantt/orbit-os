"use client";

import { useState, useTransition } from "react";
import {
  BookOpen,
  Video,
  FileText,
  ExternalLink,
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  PlayCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Trash2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  updateCourseUnitStatus,
  autoScheduleCourse,
  deleteLearningResource,
  createCourseUnit,
  type LearningResource,
  type CourseUnit,
} from "@/app/(app)/learning/actions";

interface LearningCardProps {
  resource: LearningResource;
}

export function LearningCard({ resource }: LearningCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [newUnitMin, setNewUnitMin] = useState("");

  const units = resource.course_units || [];
  const completedCount = units.filter((u) => u.status === "completed").length;
  const totalCount = units.length > 0 ? units.length : resource.total_units || 0;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const typeIcon = {
    playlist: <Video className="w-4 h-4 text-red-500" />,
    course: <BookOpen className="w-4 h-4 text-blue-500" />,
    paper: <FileText className="w-4 h-4 text-purple-500" />,
    pdf: <FileText className="w-4 h-4 text-orange-500" />,
    article: <FileText className="w-4 h-4 text-emerald-500" />,
    book: <BookOpen className="w-4 h-4 text-amber-500" />,
    other: <BookOpen className="w-4 h-4 text-muted-foreground" />,
  }[resource.type] || <BookOpen className="w-4 h-4" />;

  function handleUnitToggle(unit: CourseUnit) {
    const nextStatus = unit.status === "completed" ? "not_started" : "completed";
    startTransition(async () => {
      try {
        await updateCourseUnitStatus(unit.id, nextStatus);
        toast.success(nextStatus === "completed" ? `Marked "${unit.title}" completed!` : `Unchecked "${unit.title}"`);
      } catch (err: any) {
        toast.error(err.message || "Failed to update unit");
      }
    });
  }

  function handleAutoSchedule() {
    startTransition(async () => {
      try {
        const res = await autoScheduleCourse(resource.id);
        toast.success(`Distributed & scheduled ${res.scheduledCount} units into Daily Flow!`);
      } catch (err: any) {
        toast.error(err.message || "Failed to schedule course");
      }
    });
  }

  function handleDelete() {
    if (!confirm(`Are you sure you want to move "${resource.title}" to Trash?`)) return;
    startTransition(async () => {
      try {
        await deleteLearningResource(resource.id, resource.title);
        toast.success(`Moved "${resource.title}" to Trash`);
      } catch (err: any) {
        toast.error(err.message || "Failed to delete");
      }
    });
  }

  function handleAddUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!newUnitTitle.trim()) return;
    startTransition(async () => {
      try {
        await createCourseUnit({
          resource_id: resource.id,
          unit_number: units.length + 1,
          title: newUnitTitle.trim(),
          duration_minutes: newUnitMin ? parseInt(newUnitMin, 10) : undefined,
        });
        setNewUnitTitle("");
        setNewUnitMin("");
        toast.success("Added unit!");
      } catch (err: any) {
        toast.error(err.message || "Failed to add unit");
      }
    });
  }

  return (
    <div className="flex flex-col border rounded-none bg-card p-5 gap-4 shadow-sm hover:border-foreground/20 transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-none bg-muted border flex items-center justify-center">
            {typeIcon}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-lg text-foreground tracking-tight">{resource.title}</span>
              <Badge variant="outline" className="uppercase text-[10px] font-mono px-1.5 py-0.5">
                {resource.type}
              </Badge>
              {resource.preferred_time_block && (
                <Badge variant="secondary" className="capitalize text-[10px]">
                  {resource.preferred_time_block} Block
                </Badge>
              )}
            </div>

            {resource.description && (
              <p className="text-sm text-muted-foreground line-clamp-2">{resource.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {resource.url && (
            <a
              href={resource.url}
              target="_blank"
              rel="noreferrer"
              className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-none transition-colors"
              title="Open Resource URL"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            disabled={isPending}
            className="text-muted-foreground hover:text-destructive h-8 w-8"
            title="Delete Course"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-2 border-y border-border/50 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" />
          <span>
            <strong className="text-foreground">{completedCount}</strong> / {totalCount} Units
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          <span>
            {resource.total_minutes ? (
              <strong className="text-foreground">{(Number(resource.total_minutes) / 60).toFixed(1)} hrs</strong>
            ) : (
              "Duration N/A"
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          <span>
            Deadline:{" "}
            {resource.target_date ? (
              <strong className="text-foreground">{resource.target_date}</strong>
            ) : (
              "No date"
            )}
          </span>
        </div>

        <div className="flex items-center justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={handleAutoSchedule}
            disabled={isPending || units.length === 0}
            className="h-7 px-2.5 text-xs gap-1.5 bg-yellow-500/10 border-yellow-500/30 text-yellow-600 dark:text-yellow-400 hover:bg-yellow-500/20"
            title="Automatically schedule videos into Daily Flow"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto-Schedule Daily Flow
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-muted-foreground">Course Completion Progress</span>
          <span className="font-mono text-foreground">{percent}%</span>
        </div>
        <div className="w-full bg-muted rounded-none h-2 overflow-hidden">
          <div
            className="bg-primary h-full rounded-none transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Accordion for Units */}
      <div className="flex flex-col">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setExpanded(!expanded)}
          className="flex items-center justify-between w-full text-xs text-muted-foreground hover:text-foreground h-8 px-2 mt-1"
        >
          <span>
            View Unit Breakdown ({completedCount}/{units.length} completed)
          </span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>

        {expanded && (
          <div className="flex flex-col gap-2 mt-3 pt-3 border-t border-border/50">
            {units.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2 text-center">
                No video or chapter units added yet. Add units below to enable Daily Flow scheduling!
              </p>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
                {units.map((unit) => (
                  <div
                    key={unit.id}
                    className={`flex items-center justify-between p-2 rounded-none border text-xs transition-colors ${
                      unit.status === "completed"
                        ? "bg-muted/40 border-border/40 text-muted-foreground line-through"
                        : "bg-background border-border hover:border-foreground/30"
                    }`}
                  >
                    <div
                      className="flex items-center gap-2.5 cursor-pointer flex-1"
                      onClick={() => handleUnitToggle(unit)}
                    >
                      {unit.status === "completed" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-muted-foreground shrink-0 hover:text-primary" />
                      )}
                      <span className="font-medium">
                        {unit.unit_number}. {unit.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {unit.duration_minutes && (
                        <span className="text-[11px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                          {unit.duration_minutes}m
                        </span>
                      )}
                      {unit.scheduled_date && (
                        <Badge variant="outline" className="text-[10px] font-mono px-1 py-0">
                          {unit.scheduled_date}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Add Unit form inside card */}
            <form onSubmit={handleAddUnit} className="flex items-center gap-2 mt-2 pt-2 border-t border-border/40">
              <input
                type="text"
                placeholder="Add video or chapter unit..."
                value={newUnitTitle}
                onChange={(e) => setNewUnitTitle(e.target.value)}
                className="flex-1 bg-muted/50 border rounded px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <input
                type="number"
                placeholder="Min"
                value={newUnitMin}
                onChange={(e) => setNewUnitMin(e.target.value)}
                className="w-16 bg-muted/50 border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <Button type="submit" size="sm" variant="secondary" disabled={isPending || !newUnitTitle.trim()} className="h-7 text-xs px-2.5">
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Unit
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
