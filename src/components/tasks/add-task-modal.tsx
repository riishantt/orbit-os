"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Sparkles } from "lucide-react";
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
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { TIME_BLOCK_ORDER, TIME_BLOCK_LABELS, TIME_BLOCK_ICONS, toDateString } from "@/lib/time-blocks";
import { createTask } from "@/app/(app)/tasks/actions";
import { createCategoryItem } from "@/app/(app)/settings/actions";
import { CURATED_COLORS } from "@/lib/colors";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";
import type { PriorityEnum, TimeBlockEnum } from "@/lib/supabase/types";

export interface AddTaskDraft {
  name?: string;
  categoryId?: string;
  subcategoryId?: string;
  subSubcategoryId?: string;
  priority?: PriorityEnum;
  scheduledDate?: string;
  dueHour?: string;
  dueMinute?: string;
  timeBlock?: TimeBlockEnum;
  /** One of the Reminder select's values: "default" | "none" | "0" | "5" | "10" | "15" | "30" | "60". */
  reminderVal?: string;
  context?: string;
}

interface AddTaskModalProps {
  categories: CategoryTreeItem[];
  /** Controlled open state, e.g. for opening pre-filled from a voice capture. Uncontrolled (with its own trigger button) if omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Fields to pre-fill whenever the modal transitions to open — used for voice-capture review. */
  initialValues?: AddTaskDraft;
  /** Hide the built-in "Add Task" trigger button, for controlled/global usage. */
  hideTrigger?: boolean;
}

const DUE_HOURS = Array.from({ length: 24 }, (_, hour) => hour.toString().padStart(2, "0"));
const DUE_MINUTES = Array.from({ length: 60 }, (_, minute) => minute.toString().padStart(2, "0"));

export function AddTaskModal({ categories, open: openProp, onOpenChange, initialValues, hideTrigger }: AddTaskModalProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp !== undefined ? openProp : internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [loading, setLoading] = useState(false);
  const [localCategories, setLocalCategories] = useState<CategoryTreeItem[]>(categories);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState(CURATED_COLORS[0].value);

  // initialValues (voice-capture drafts) seed state directly at construction
  // time rather than via an effect — callers that need a fresh draft applied
  // should remount with a changing `key`, which is the React-recommended way
  // to reset state instead of syncing it reactively from props.
  const [name, setName] = useState(initialValues?.name ?? "");
  const [scheduledDate, setScheduledDate] = useState<string>(initialValues?.scheduledDate ?? toDateString());
  const [timeBlock, setTimeBlock] = useState<TimeBlockEnum>(initialValues?.timeBlock ?? "morning");
  const [dueHour, setDueHour] = useState(initialValues?.dueHour ?? "09");
  const [dueMinute, setDueMinute] = useState(initialValues?.dueMinute ?? "00");
  const [categoryId, setCategoryId] = useState<string>(initialValues?.categoryId || categories[0]?.id || "");
  const [subcategoryId, setSubcategoryId] = useState<string>(initialValues?.subcategoryId ?? "");
  const [subSubcategoryId, setSubSubcategoryId] = useState<string>(initialValues?.subSubcategoryId ?? "");
  const [priority, setPriority] = useState<PriorityEnum>(initialValues?.priority ?? "low");
  const [reminderVal, setReminderVal] = useState<string>(initialValues?.reminderVal ?? "default");
  const [context, setContext] = useState(initialValues?.context ?? "");

  const selectedCategory = localCategories.find((c) => c.id === categoryId);
  const subcategories = selectedCategory?.subcategories || [];
  const selectedSubcategory = subcategories.find((s) => s.id === subcategoryId);
  const subSubcategories = selectedSubcategory?.sub_subcategories || [];

  useEffect(() => {
    setLocalCategories(categories);
    if (!categoryId && categories[0]?.id) {
      setCategoryId(categories[0].id);
    }
  }, [categories]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !categoryId) {
      toast.error("Task Name and Category are required");
      return;
    }

    setLoading(true);
    try {
      const dueTime = scheduledDate ? `${dueHour}:${dueMinute}:00` : null;
      let reminderOffsets: number[] | null | undefined = undefined;
      if (reminderVal === "none") reminderOffsets = null;
      else if (reminderVal !== "default") reminderOffsets = [parseInt(reminderVal, 10)];

      await createTask({
        name: name.trim(),
        categoryId,
        subcategoryId: subcategoryId || null,
        subSubcategoryId: subSubcategoryId || null,
        priority,
        context: context.trim() || null,
        scheduledDate: scheduledDate || null,
        timeBlock: scheduledDate ? timeBlock : null,
        dueTime,
        reminderOffsets,
      });

      toast.success("Task created successfully");
      setName("");
      setContext("");
      setReminderVal("default");
      setPriority("low");
      setOpen(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      toast.error("Category name is required");
      return;
    }

    setCategoryLoading(true);
    try {
      const created = await createCategoryItem(
        "cat",
        null,
        newCategoryName.trim(),
        newCategoryColor
      );
      const category = {
        ...(created as unknown as Omit<CategoryTreeItem, "subcategories">),
        subcategories: [],
      };

      setLocalCategories((prev) => [...prev, category]);
      setCategoryId(category.id);
      setSubcategoryId("");
      setSubSubcategoryId("");
      setNewCategoryName("");
      setNewCategoryColor(CURATED_COLORS[0].value);
      setCategoryDialogOpen(false);
      router.refresh();
      toast.success("Category created");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create category");
    } finally {
      setCategoryLoading(false);
    }
  };

  return (
    <>
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger render={<Button className="gap-2 min-h-10 md:min-h-9" />}>
          <Plus data-icon="inline-start" className="size-4" />
          <span>Add Task</span>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initialValues ? "Review Voice-Captured Task" : "Create Task"}</DialogTitle>
          <DialogDescription>
            {initialValues
              ? "Here's what I understood from your voice capture. Edit anything, then Save to add it — or Cancel to discard."
              : "Add a new task to your Orbit workflow. Schedule it for today or save to archive."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="flex flex-col gap-4 py-2">
          <FieldGroup className="gap-4">
            {/* 1. Task Name */}
            <Field>
              <FieldLabel htmlFor="task-name">Task Name</FieldLabel>
              <Input
                id="task-name"
                placeholder="e.g. Physics Assignment 4"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </Field>

            {/* 2. Schedule */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="schedule-date">Schedule Date</FieldLabel>
                <Input
                  id="schedule-date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  name="schedule-date"
                  autoComplete="off"
                />
              </Field>

              <Field>
                <FieldLabel>Time Block</FieldLabel>
                <Select
                  value={timeBlock}
                  onValueChange={(val) => val && setTimeBlock(val as TimeBlockEnum)}
                  disabled={!scheduledDate}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {TIME_BLOCK_ORDER.map((block) => (
                        <SelectItem key={block} value={block}>
                          {TIME_BLOCK_ICONS[block]} {TIME_BLOCK_LABELS[block]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field>
              <FieldLabel>Due Time</FieldLabel>
              <div className="grid grid-cols-2 gap-3">
                <Select value={dueHour} onValueChange={(val) => val && setDueHour(val)} disabled={!scheduledDate}>
                  <SelectTrigger aria-label="Due hour">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {DUE_HOURS.map((hour) => (
                        <SelectItem key={hour} value={hour}>
                          {hour}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Select value={dueMinute} onValueChange={(val) => val && setDueMinute(val)} disabled={!scheduledDate}>
                  <SelectTrigger aria-label="Due minute">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {DUE_MINUTES.map((minute) => (
                        <SelectItem key={minute} value={minute}>
                          {minute}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </Field>

            {/* 3. Category (3-level Picker) */}
            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel>Category</FieldLabel>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() => setCategoryDialogOpen(true)}
                >
                  <Plus data-icon="inline-start" />
                  <span>New Category</span>
                </Button>
              </div>
              <div className="flex flex-col gap-2">
                <Select
                  value={categoryId}
                  onValueChange={(val) => {
                    if (!val) return;
                    setCategoryId(val);
                    setSubcategoryId("");
                    setSubSubcategoryId("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Category">
                      {selectedCategory?.name || "Select Category"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {localCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {localCategories.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Create a category here, or manage the full hierarchy in{" "}
                    <Link href="/settings?tab=categories" className="font-medium text-foreground underline underline-offset-4">
                      Settings
                    </Link>
                    .
                  </p>
                ) : (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto justify-start p-0 text-xs"
                    nativeButton={false}
                    render={<Link href="/settings?tab=categories" />}
                  >
                    Manage subcategories in Settings
                  </Button>
                )}

                {subcategories.length > 0 && (
                  <Select
                    value={subcategoryId}
                    onValueChange={(val) => {
                      if (!val) return;
                      setSubcategoryId(val);
                      setSubSubcategoryId("");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Subcategory (Optional)">
                        {selectedSubcategory?.name || "Select Subcategory (Optional)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {subcategories.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {subSubcategories.length > 0 && (
                  <Select
                    value={subSubcategoryId}
                    onValueChange={(val) => val && setSubSubcategoryId(val)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Sub-subcategory (Optional)">
                        {subSubcategories.find((ss) => ss.id === subSubcategoryId)?.name || "Select Sub-subcategory (Optional)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {subSubcategories.map((ss) => (
                        <SelectItem key={ss.id} value={ss.id}>
                          {ss.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </Field>

            {/* 4. Priority */}
            <Field>
              <FieldLabel>Priority</FieldLabel>
              <Select
                value={priority}
                onValueChange={(val) => val && setPriority(val as PriorityEnum)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            {/* Reminder */}
            <Field>
              <FieldLabel>Reminder</FieldLabel>
              <Select
                value={reminderVal}
                onValueChange={(val) => val && setReminderVal(val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default (None, or 10 min if High Priority)</SelectItem>
                  <SelectItem value="none">No Reminder</SelectItem>
                  <SelectItem value="0">At scheduled time</SelectItem>
                  <SelectItem value="5">5 min before</SelectItem>
                  <SelectItem value="10">10 min before</SelectItem>
                  <SelectItem value="15">15 min before</SelectItem>
                  <SelectItem value="30">30 min before</SelectItem>
                  <SelectItem value="60">1 hour before</SelectItem>
                  {!["default", "none", "0", "5", "10", "15", "30", "60"].includes(reminderVal) && (
                    <SelectItem value={reminderVal}>{reminderVal} min before</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </Field>

            {/* 5. Context */}
            <Field>
              <div className="flex items-center justify-between mb-1">
                <FieldLabel htmlFor="task-context">Context (Markdown)</FieldLabel>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 gap-1 text-xs text-primary"
                  onClick={() => toast.info("AI Context Improvement will unlock in Phase 4")}
                >
                  <Sparkles className="size-3" />
                  Improve
                </Button>
              </div>
              <Textarea
                id="task-context"
                placeholder="Instructions, links, requirements, notes…"
                rows={3}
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
              {loading ? "Saving…" : "Save Task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Category</DialogTitle>
            <DialogDescription>
              Add a top-level task category. Subcategories can be managed from Settings.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="flex flex-col gap-4 py-2">
            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="new-task-category-name">Name</FieldLabel>
                <Input
                  id="new-task-category-name"
                  value={newCategoryName}
                  onChange={(event) => setNewCategoryName(event.target.value)}
                  placeholder="e.g. Learning"
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Theme Color</FieldLabel>
                <div className="flex flex-wrap gap-2 pt-1">
                  {CURATED_COLORS.map((colorOption) => (
                    <button
                      key={colorOption.value}
                      type="button"
                      aria-label={colorOption.label}
                      aria-pressed={newCategoryColor === colorOption.value}
                      onClick={() => setNewCategoryColor(colorOption.value)}
                      className="size-7 rounded-full ring-offset-background transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[selected=true]:ring-2 data-[selected=true]:ring-ring"
                      data-selected={newCategoryColor === colorOption.value}
                      style={{ backgroundColor: colorOption.value }}
                    />
                  ))}
                </div>
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCategoryDialogOpen(false)}
                disabled={categoryLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={categoryLoading}>
                {categoryLoading ? "Creating..." : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
      </DialogContent>
    </Dialog>
    </>
  );
}
