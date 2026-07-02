"use client";

import { History } from "lucide-react";
import { rolloverLabel } from "@/lib/time-blocks";
import type { TimeBlockEnum } from "@/lib/supabase/types";

interface RolledOverBadgeProps {
  originalBlock: TimeBlockEnum;
}

export function RolledOverBadge({ originalBlock }: RolledOverBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20 shrink-0">
      <History className="size-2.5" />
      <span>{rolloverLabel(originalBlock)}</span>
    </span>
  );
}
