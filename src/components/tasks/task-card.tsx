"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  CalendarPlus,
  MoreVertical,
  Archive,
  Trash2,
  Clock,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PRIORITY_CONFIG, TIME_BLOCK_ORDER, TIME_BLOCK_LABELS, TIME_BLOCK_ICONS } from "@/lib/time-blocks";
import { addTaskToToday, toggleTaskArchive, deleteTask } from "@/app/(app)/tasks/actions";
import type { TimeBlockEnum } from "@/lib/supabase/types";

interface TaskCardProps {
  task: {
    id: string;
    name: string;
    priority: "low" | "medium" | "high";
    context: string | null;
    archived: boolean;
    created_by: "user" | "ai";
    category?: { id: string; name: string; color: string | null } | null;
    subcategory?: { id: string; name: string; color: string | null } | null;
    sub_subcategory?: { id: string; name: string; color: string | null } | null;
  };
}

export function TaskCard({ task }: TaskCardProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const prio = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;
  const catColor = task.category?.color || "#888";

  const handleAddToToday = async (block: TimeBlockEnum) => {
    try {
      await addTaskToToday(task.id, block);
      toast.success(`Added "${task.name}" to Today's ${TIME_BLOCK_LABELS[block]}`);
      setPopoverOpen(false);
    } catch (err) {
      toast.error("Failed to schedule task for today");
    }
  };

  const handleArchive = async () => {
    try {
      await toggleTaskArchive(task.id, !task.archived);
      toast.success(task.archived ? "Task unarchived" : "Task archived");
    } catch (err) {
      toast.error("Failed to update archive status");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteTask(task.id, task.name);
      toast.success(`Deleted "${task.name}"`);
    } catch (err) {
      toast.error("Failed to delete task");
    }
  };

  return (
    <div
      className="group relative flex items-center justify-between gap-4 rounded-none border border-border/80 bg-card p-3.5 transition-all hover:border-border hover:shadow-sm"
      style={{ borderLeftColor: catColor, borderLeftWidth: "4px" }}
    >
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-foreground break-words line-clamp-2 sm:truncate sm:line-clamp-none">{task.name}</span>
          {task.created_by === "ai" && (
            <Badge variant="secondary" className="gap-1 text-xs">
              <Sparkles className="size-3 text-primary" />
              AI
            </Badge>
          )}
          <span className={`text-xs px-2 py-0.5 rounded-none font-medium ${prio.bgClass}`}>
            {prio.label}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground truncate">
          <span>{task.category?.name || "Uncategorized"}</span>
          {task.subcategory && <span>› {task.subcategory.name}</span>}
          {task.sub_subcategory && <span>› {task.sub_subcategory.name}</span>}
        </div>

        {task.context && (
          <p className="text-xs text-muted-foreground/80 line-clamp-1 mt-0.5">
            {task.context}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger render={<Button size="sm" variant="secondary" className="gap-1.5 min-h-10 md:min-h-8" />}>
            <CalendarPlus data-icon="inline-start" className="size-3.5" />
            <span>Add to Today</span>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-48 p-2">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold px-2 py-1 text-muted-foreground">
                Select Time Block
              </span>
              {TIME_BLOCK_ORDER.map((block) => (
                <Button
                  key={block}
                  variant="ghost"
                  size="sm"
                  className="justify-start gap-2 min-h-10 md:min-h-8 font-normal"
                  onClick={() => handleAddToToday(block)}
                >
                  <span>{TIME_BLOCK_ICONS[block]}</span>
                  <span>{TIME_BLOCK_LABELS[block]}</span>
                </Button>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-10 md:size-8" />}>
            <MoreVertical className="size-4 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleArchive} className="gap-2">
              <Archive className="size-4" />
              <span>{task.archived ? "Unarchive" : "Archive"}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleDelete}
              className="gap-2 text-destructive focus:text-destructive"
            >
              <Trash2 className="size-4" />
              <span>Delete</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
