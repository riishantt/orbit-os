"use client";

import { useState } from "react";
import { ChevronDown, CheckCircle2 } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

interface TimeBlockSectionProps {
  title: string;
  icon: string;
  type: "habits" | "tasks";
  isCurrentBlock: boolean;
  isElapsedBlock: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
  totalCount: number;
  incompleteCount: number;
}

export function TimeBlockSection({
  title,
  icon,
  type,
  isCurrentBlock,
  isElapsedBlock,
  defaultOpen,
  children,
  totalCount,
  incompleteCount,
}: TimeBlockSectionProps) {
  // Auto-collapse if elapsed, unless overridden
  const initialOpen = defaultOpen !== undefined ? defaultOpen : !isElapsedBlock || incompleteCount > 0;
  const [open, setOpen] = useState(initialOpen);

  if (totalCount === 0) return null; // Don't show empty sections

  const allCompleted = totalCount > 0 && incompleteCount === 0;

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "flex flex-col gap-2 rounded-none border p-3.5 transition-all",
        isCurrentBlock && "border-primary/50 bg-primary/5 shadow-sm ring-1 ring-primary/20",
        !isCurrentBlock && "border-border/60 bg-card/60",
        allCompleted && !open && "border-green-500/40 bg-green-500/5"
      )}
    >
      <CollapsibleTrigger className="flex items-center justify-between gap-3 w-full min-h-11 md:min-h-8 py-1 text-left font-semibold text-sm focus:outline-none">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span>{icon}</span>
          <span className={cn("break-words", isCurrentBlock && "text-primary font-bold")}>{title}</span>
          {isCurrentBlock && (
            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-primary text-primary-foreground font-bold shrink-0">
              Current
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Status badges when collapsed */}
          {!open && (
            <>
              {allCompleted ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-600 dark:text-green-400 border border-green-500/30 px-2 py-0.5 rounded-none bg-green-500/10">
                  <CheckCircle2 className="size-3.5" />
                  <span>Completed</span>
                </span>
              ) : incompleteCount > 0 ? (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-none text-xs font-bold bg-destructive text-destructive-foreground">
                  {incompleteCount}
                </span>
              ) : null}
            </>
          )}

          <ChevronDown
            className={cn("size-4 text-muted-foreground transition-transform duration-200", open && "rotate-180")}
          />
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent className="flex flex-col gap-2 pt-1.5">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
