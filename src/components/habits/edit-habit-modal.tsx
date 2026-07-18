"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Edit } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { TIME_BLOCK_ORDER, TIME_BLOCK_LABELS, TIME_BLOCK_ICONS } from "@/lib/time-blocks";
import { CURATED_COLORS } from "@/lib/colors";
import { DayPicker } from "@/components/habits/day-picker";
import { updateHabit } from "@/app/(app)/habits/actions";
import type { HabitWithStreak } from "@/app/(app)/habits/actions";
import type { TimeBlockEnum } from "@/lib/supabase/types";

interface EditHabitModalProps {
  habit: HabitWithStreak;
}

export function EditHabitModal({ habit }: EditHabitModalProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState(habit.name);
  const [timeBlock, setTimeBlock] = useState<TimeBlockEnum>(habit.time_block);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(habit.days_of_week);
  const [color, setColor] = useState<string>(habit.color || CURATED_COLORS[0].value);
  const [context, setContext] = useState(habit.context || "");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Habit Name is required");
      return;
    }

    setLoading(true);
    try {
      await updateHabit(habit.id, {
        name: name.trim(),
        timeBlock,
        daysOfWeek,
        color,
        context: context.trim() || null,
      });

      toast.success("Habit updated successfully");
      setOpen(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update habit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon" className="size-8" />}>
        <Edit className="size-4 text-muted-foreground" />
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Habit</DialogTitle>
          <DialogDescription>
            Update scheduling, active days, or theme for {habit.name}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col gap-4 py-2">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="edit-habit-name">Habit Name</FieldLabel>
              <Input
                id="edit-habit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </Field>

            <Field>
              <FieldLabel>Time Block</FieldLabel>
              <Select
                value={timeBlock}
                onValueChange={(val) => val && setTimeBlock(val as TimeBlockEnum)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_BLOCK_ORDER.map((block) => (
                    <SelectItem key={block} value={block}>
                      {TIME_BLOCK_ICONS[block]} {TIME_BLOCK_LABELS[block]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel>Active Days</FieldLabel>
              <DayPicker value={daysOfWeek} onChange={setDaysOfWeek} />
            </Field>

            <Field>
              <FieldLabel>Color Theme</FieldLabel>
              <div className="flex flex-wrap gap-2 pt-1">
                {CURATED_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    className="size-6 rounded-none transition-transform hover:scale-110"
                    style={{ backgroundColor: c.value }}
                    aria-label={c.label}
                  >
                    {color === c.value && (
                      <span className="flex items-center justify-center text-white text-xs font-bold">
                        ✓
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="edit-habit-context">Context / Notes</FieldLabel>
              <Textarea
                id="edit-habit-context"
                rows={2}
                value={context}
                onChange={(e) => setContext(e.target.value)}
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
