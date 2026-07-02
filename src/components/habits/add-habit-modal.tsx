"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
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
import { createHabit } from "@/app/(app)/habits/actions";
import type { TimeBlockEnum } from "@/lib/supabase/types";

export function AddHabitModal() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [timeBlock, setTimeBlock] = useState<TimeBlockEnum>("morning");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [color, setColor] = useState<string>(CURATED_COLORS[0].value);
  const [context, setContext] = useState("");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Habit Name is required");
      return;
    }

    setLoading(true);
    try {
      await createHabit({
        name: name.trim(),
        timeBlock,
        daysOfWeek,
        color,
        context: context.trim() || null,
      });

      toast.success("Habit created successfully");
      setName("");
      setContext("");
      setOpen(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to create habit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="gap-2" />}>
        <Plus data-icon="inline-start" className="size-4" />
        <span>Add Habit</span>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Habit</DialogTitle>
          <DialogDescription>
            Define a recurring habit with specific active days and time block.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col gap-4 py-2">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="habit-name">Habit Name</FieldLabel>
              <Input
                id="habit-name"
                placeholder="e.g. 20m Morning Stretch"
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
                    className="size-6 rounded-full transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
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
              <FieldLabel htmlFor="habit-context">Context / Notes</FieldLabel>
              <Textarea
                id="habit-context"
                placeholder="Motivation, checklist, routine details..."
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
              {loading ? "Saving..." : "Create Habit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
