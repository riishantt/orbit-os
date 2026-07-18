"use client";

import { useState } from "react";
import { BookOpen, Video, FileText, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { Empty } from "@/components/ui/empty";
import { AddLearningModal } from "@/components/learning/add-learning-modal";
import { LearningCard } from "@/components/learning/learning-card";
import type { LearningResource } from "@/app/(app)/learning/actions";

interface LearningClientProps {
  resources: LearningResource[];
}

export function LearningClient({ resources }: LearningClientProps) {
  const [filter, setFilter] = useState<"all" | "in_progress" | "completed">("all");

  const totalCourses = resources.length;
  const totalUnitsCompleted = resources.reduce(
    (sum, r) => sum + (r.course_units?.filter((u) => u.status === "completed").length || 0),
    0
  );
  const totalUnitsAll = resources.reduce(
    (sum, r) => sum + (r.course_units?.length || r.total_units || 0),
    0
  );
  const totalMinutesAll = resources.reduce((sum, r) => sum + Number(r.total_minutes || 0), 0);

  const filteredResources = resources.filter((r) => {
    if (filter === "completed") return r.status === "completed" || (r.course_units && r.course_units.length > 0 && r.course_units.every((u) => u.status === "completed"));
    if (filter === "in_progress") return r.status === "in_progress" || (r.course_units && r.course_units.some((u) => u.status === "completed") && !r.course_units.every((u) => u.status === "completed"));
    return true;
  });

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            Learning & Courses
          </h1>
          <p className="text-sm text-muted-foreground">
            Track playlists, courses, and PDFs. Automatically schedule video units across your Daily Flow to achieve your learning deadlines.
          </p>
        </div>

        <AddLearningModal />
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border rounded-none bg-card p-4 flex items-center gap-3.5 shadow-sm">
          <div className="p-3 rounded-none bg-blue-500/10 text-blue-500">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-foreground">{totalCourses}</div>
            <div className="text-xs text-muted-foreground font-medium">Active Learning Goals</div>
          </div>
        </div>

        <div className="border rounded-none bg-card p-4 flex items-center gap-3.5 shadow-sm">
          <div className="p-3 rounded-none bg-emerald-500/10 text-emerald-500">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-foreground">
              {totalUnitsCompleted} <span className="text-sm text-muted-foreground font-normal">/ {totalUnitsAll}</span>
            </div>
            <div className="text-xs text-muted-foreground font-medium">Videos & Chapters Completed</div>
          </div>
        </div>

        <div className="border rounded-none bg-card p-4 flex items-center gap-3.5 shadow-sm">
          <div className="p-3 rounded-none bg-yellow-500/10 text-yellow-500">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-foreground">
              {(totalMinutesAll / 60).toFixed(1)} <span className="text-sm text-muted-foreground font-normal">hrs</span>
            </div>
            <div className="text-xs text-muted-foreground font-medium">Total Tracked Course Time</div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      {resources.length > 0 && (
        <div className="flex items-center gap-2 border-b pb-3">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-none text-xs font-semibold transition-colors ${
              filter === "all" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            All Goals ({resources.length})
          </button>
          <button
            onClick={() => setFilter("in_progress")}
            className={`px-3 py-1.5 rounded-none text-xs font-semibold transition-colors ${
              filter === "in_progress" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            In Progress
          </button>
          <button
            onClick={() => setFilter("completed")}
            className={`px-3 py-1.5 rounded-none text-xs font-semibold transition-colors ${
              filter === "completed" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            Completed
          </button>
        </div>
      )}

      {/* Resource List / Empty State */}
      {filteredResources.length === 0 ? (
        <Empty className="py-16 border rounded-none bg-card/40">
          <div className="flex flex-col items-center text-center gap-2 max-w-md">
            <Sparkles className="w-8 h-8 text-yellow-500 mb-1" />
            <h3 className="font-semibold text-lg text-foreground">No learning resources found</h3>
            <p className="text-sm text-muted-foreground">
              Add a YouTube playlist, course link, or research paper. Orbit will break it down into units and schedule daily sessions into your Daily Flow.
            </p>
            <div className="mt-3">
              <AddLearningModal />
            </div>
          </div>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {filteredResources.map((resource) => (
            <LearningCard key={resource.id} resource={resource} />
          ))}
        </div>
      )}
    </div>
  );
}
