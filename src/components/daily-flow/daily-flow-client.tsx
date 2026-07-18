"use client";

import { useState } from "react";
import { Empty } from "@/components/ui/empty";
import { DailyFlowHeader } from "@/components/daily-flow/daily-flow-header";
import { TimeBlockSection } from "@/components/daily-flow/time-block-section";
import { TaskRow } from "@/components/daily-flow/task-row";
import { HabitRow } from "@/components/daily-flow/habit-row";
import {
  TIME_BLOCK_ORDER,
  TIME_BLOCK_LABELS,
  TIME_BLOCK_ICONS,
  getCurrentTimeBlock,
  isBlockElapsed,
  parseTimeBlockHours,
} from "@/lib/time-blocks";
import type { DailyFlowFilters } from "@/components/daily-flow/daily-flow-header";
import type { DailyFlowTaskOccurrence, DailyFlowHabitOccurrence } from "@/app/(app)/daily-flow-actions";

interface DailyFlowClientProps {
  initialData: {
    settings: any;
    taskOccurrences: DailyFlowTaskOccurrence[];
    habitOccurrences: DailyFlowHabitOccurrence[];
    categories: any[];
  };
  currentDate: string;
}

export function DailyFlowClient({ initialData, currentDate }: DailyFlowClientProps) {
  const [filters, setFilters] = useState<DailyFlowFilters>({
    hideHabits: false,
    hideTasks: false,
    hideCompleted: false,
    hideRolledOver: false,
    focusMode: false,
  });

  const hours = parseTimeBlockHours(initialData.settings?.time_block_hours);
  const currentBlock = getCurrentTimeBlock(hours);

  // Compute completion stats across today
  const allHabits = initialData.habitOccurrences;
  const allTasks = initialData.taskOccurrences;

  const totalItems = allHabits.length + allTasks.length;
  const completedItems =
    allHabits.filter((h) => Boolean(h.completed_at)).length +
    allTasks.filter((t) => Boolean(t.completed_at)).length;

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto">
      <DailyFlowHeader
        filters={filters}
        onChange={setFilters}
        completedStats={{ done: completedItems, total: totalItems }}
        currentDate={currentDate}
      />

      {totalItems === 0 ? (
        <Empty className="py-16 border rounded-none bg-card/40">
          <div className="flex flex-col items-center text-center gap-2 max-w-md">
            <h3 className="font-semibold text-lg text-foreground">Your schedule is empty for today</h3>
            <p className="text-sm text-muted-foreground">
              Add tasks from the Tasks page using "Add to Today", or create recurring routines on the Habits page.
            </p>
          </div>
        </Empty>
      ) : (
        <div className="flex flex-col gap-6">
          {TIME_BLOCK_ORDER.map((block) => {
            const isCurrent = block === currentBlock;
            const isElapsed = isBlockElapsed(block, hours);

            // If focus mode is on, hide non-current blocks
            if (filters.focusMode && !isCurrent) return null;

            // 1. Get habits originally scheduled for this block
            let habitsInBlock = allHabits.filter((h) => h.habit.time_block === block);
            if (filters.hideCompleted) {
              habitsInBlock = habitsInBlock.filter((h) => !h.completed_at);
            }

            // 2. Get tasks originally scheduled for this block
            let nativeTasksInBlock = allTasks.filter((t) => t.time_block === block);

            // 3. Check for rolled over tasks into current block
            let rolledOverTasksInBlock: { occ: DailyFlowTaskOccurrence; fromBlock: typeof block }[] = [];
            if (isCurrent && !filters.hideRolledOver) {
              // Any task from earlier blocks today that is incomplete rolls into current block!
              for (const earlierBlock of TIME_BLOCK_ORDER) {
                if (earlierBlock === currentBlock) break;
                if (isBlockElapsed(earlierBlock, hours)) {
                  const incompleteEarlierTasks = allTasks.filter(
                    (t) => t.time_block === earlierBlock && !t.completed_at
                  );
                  incompleteEarlierTasks.forEach((t) => {
                    rolledOverTasksInBlock.push({ occ: t, fromBlock: earlierBlock });
                  });
                }
              }
            }

            let tasksToRender = [
              ...nativeTasksInBlock.map((t) => ({ occ: t, isRolledOver: false, fromBlock: undefined })),
              ...rolledOverTasksInBlock.map((item) => ({
                occ: item.occ,
                isRolledOver: true,
                fromBlock: item.fromBlock,
              })),
            ];

            if (filters.hideCompleted) {
              tasksToRender = tasksToRender.filter((item) => !item.occ.completed_at);
            }

            const habitsIncomplete = habitsInBlock.filter((h) => !h.completed_at && !h.skipped_at).length;
            const tasksIncomplete = tasksToRender.filter((item) => !item.occ.completed_at).length;

            return (
              <div key={block} className="flex flex-col gap-3">
                {/* Habits Section */}
                {!filters.hideHabits && habitsInBlock.length > 0 && (
                  <TimeBlockSection
                    title={`${TIME_BLOCK_LABELS[block]} Habits`}
                    icon={TIME_BLOCK_ICONS[block]}
                    type="habits"
                    isCurrentBlock={isCurrent}
                    isElapsedBlock={isElapsed}
                    totalCount={habitsInBlock.length}
                    incompleteCount={habitsIncomplete}
                  >
                    {habitsInBlock.map((occ) => (
                      <HabitRow key={occ.id} occurrence={occ} />
                    ))}
                  </TimeBlockSection>
                )}

                {/* Tasks Section */}
                {!filters.hideTasks && tasksToRender.length > 0 && (
                  <TimeBlockSection
                    title={`${TIME_BLOCK_LABELS[block]} Tasks`}
                    icon={TIME_BLOCK_ICONS[block]}
                    type="tasks"
                    isCurrentBlock={isCurrent}
                    isElapsedBlock={isElapsed}
                    totalCount={tasksToRender.length}
                    incompleteCount={tasksIncomplete}
                  >
                    {tasksToRender.map((item) => (
                      <TaskRow
                        key={`${item.occ.id}-${item.isRolledOver ? "rolled" : "native"}`}
                        occurrence={item.occ}
                        isRolledOver={item.isRolledOver}
                        originalBlock={item.fromBlock}
                        currentDate={currentDate}
                      />
                    ))}
                  </TimeBlockSection>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
