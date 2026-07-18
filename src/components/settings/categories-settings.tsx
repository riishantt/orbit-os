"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Edit, Trash2, ChevronRight, Folder, FolderTree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { CURATED_COLORS } from "@/lib/colors";
import { createCategoryItem, updateCategoryItem, deleteCategoryItem } from "@/app/(app)/settings/actions";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";

interface CategoriesSettingsProps {
  initialTree: CategoryTreeItem[];
}

export function CategoriesSettings({ initialTree }: CategoriesSettingsProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<{
    action: "create" | "edit";
    level: "cat" | "sub" | "subsub";
    parentId?: string | null;
    id?: string;
    initialName?: string;
    initialColor?: string | null;
  } | null>(null);

  const [name, setName] = useState("");
  const [color, setColor] = useState(CURATED_COLORS[0].value);
  const [loading, setLoading] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    level: "cat" | "sub" | "subsub";
    id: string;
    itemName: string;
  } | null>(null);

  const openCreateModal = (level: "cat" | "sub" | "subsub", parentId: string | null = null) => {
    setModalMode({ action: "create", level, parentId });
    setName("");
    setColor(CURATED_COLORS[0].value);
    setModalOpen(true);
  };

  const openEditModal = (level: "cat" | "sub" | "subsub", id: string, initialName: string, initialColor: string | null) => {
    setModalMode({ action: "edit", level, id, initialName, initialColor });
    setName(initialName);
    setColor(initialColor || CURATED_COLORS[0].value);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !modalMode) return;
    setLoading(true);

    try {
      if (modalMode.action === "create") {
        await createCategoryItem(modalMode.level, modalMode.parentId || null, name.trim(), color);
        toast.success("Created successfully");
      } else if (modalMode.id) {
        const tableMap: Record<string, any> = {
          cat: "categories",
          sub: "subcategories",
          subsub: "sub_subcategories",
        };
        await updateCategoryItem(tableMap[modalMode.level], modalMode.id, name.trim(), color);
        toast.success("Updated successfully");
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = (level: "cat" | "sub" | "subsub", id: string, itemName: string) => {
    setDeleteConfirm({ open: true, level, id, itemName });
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    setLoading(true);
    const { level, id, itemName } = deleteConfirm;
    const tableMap: Record<string, any> = {
      cat: "categories",
      sub: "subcategories",
      subsub: "sub_subcategories",
    };
    try {
      await deleteCategoryItem(tableMap[level], id, itemName);
      toast.success(`Deleted "${itemName}"`);
    } catch (err) {
      toast.error("Failed to delete item");
    } finally {
      setLoading(false);
      setDeleteConfirm(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">3-Level Category Hierarchy</h3>
          <p className="text-sm text-muted-foreground">
            Organize tasks into Categories, Subcategories, and Sub-subcategories.
          </p>
        </div>
        <Button onClick={() => openCreateModal("cat")} className="gap-2" size="sm">
          <Plus data-icon="inline-start" className="size-4" />
          <span>New Category</span>
        </Button>
      </div>

      <div className="flex flex-col gap-3 border rounded-none p-4 bg-card">
        {initialTree.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No categories defined. Create your first top-level category above.
          </div>
        ) : (
          initialTree.map((cat) => (
            <Collapsible key={cat.id} defaultOpen className="border rounded-none p-3 bg-background">
              <div className="flex items-center justify-between gap-2">
                <CollapsibleTrigger className="group flex items-center gap-2 font-semibold text-sm hover:text-primary transition-colors text-left flex-1">
                  <ChevronRight className="size-4 transition-transform group-data-[state=open]:rotate-90" />
                  <span className="size-3 rounded-none shrink-0" style={{ backgroundColor: cat.color || "#888" }} />
                  <span>{cat.name}</span>
                </CollapsibleTrigger>

                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => openCreateModal("sub", cat.id)}>
                    <Plus className="size-3" /> Subcategory
                  </Button>
                  <Button variant="ghost" size="icon" className="size-7" onClick={() => openEditModal("cat", cat.id, cat.name, cat.color)}>
                    <Edit className="size-3.5 text-muted-foreground" />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-7 text-destructive hover:text-destructive" onClick={() => confirmDelete("cat", cat.id, cat.name)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>

              <CollapsibleContent className="pl-6 pt-2 flex flex-col gap-2 border-l-2 ml-2 mt-2 border-border/50">
                {cat.subcategories.map((sub) => (
                  <Collapsible key={sub.id} defaultOpen className="border border-border/40 rounded-none p-2 bg-muted/20">
                    <div className="flex items-center justify-between gap-2">
                      <CollapsibleTrigger className="group flex items-center gap-2 font-medium text-xs hover:text-primary transition-colors text-left flex-1">
                        <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" />
                        <Folder className="size-3.5 text-muted-foreground" />
                        <span>{sub.name}</span>
                      </CollapsibleTrigger>

                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" className="h-6 text-[11px] gap-1 px-2" onClick={() => openCreateModal("subsub", sub.id)}>
                          <Plus className="size-3" /> Sub-sub
                        </Button>
                        <Button variant="ghost" size="icon" className="size-6" onClick={() => openEditModal("sub", sub.id, sub.name, sub.color)}>
                          <Edit className="size-3 text-muted-foreground" />
                        </Button>
                        <Button variant="ghost" size="icon" className="size-6 text-destructive hover:text-destructive" onClick={() => confirmDelete("sub", sub.id, sub.name)}>
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    </div>

                    <CollapsibleContent className="pl-6 pt-1.5 flex flex-col gap-1.5 border-l border-border/40 ml-2 mt-1.5">
                      {sub.sub_subcategories.map((subsub) => (
                        <div key={subsub.id} className="flex items-center justify-between gap-2 py-1 px-2 rounded hover:bg-muted/50 text-xs">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <FolderTree className="size-3" />
                            <span className="text-foreground">{subsub.name}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="size-5" onClick={() => openEditModal("subsub", subsub.id, subsub.name, subsub.color)}>
                              <Edit className="size-2.5 text-muted-foreground" />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-5 text-destructive hover:text-destructive" onClick={() => confirmDelete("subsub", subsub.id, subsub.name)}>
                              <Trash2 className="size-2.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                ))}
              </CollapsibleContent>
            </Collapsible>
          ))
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {modalMode?.action === "create" ? "Create" : "Edit"}{" "}
              {modalMode?.level === "cat" ? "Category" : modalMode?.level === "sub" ? "Subcategory" : "Sub-subcategory"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-4 py-2">
            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="cat-item-name">Name</FieldLabel>
                <Input id="cat-item-name" value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>

              {modalMode?.level === "cat" && (
                <Field>
                  <FieldLabel>Theme Color</FieldLabel>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {CURATED_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setColor(c.value)}
                        className="size-6 rounded-none transition-transform hover:scale-110"
                        style={{ backgroundColor: c.value }}
                      >
                        {color === c.value && <span className="flex items-center justify-center text-white text-xs font-bold">✓</span>}
                      </button>
                    ))}
                  </div>
                </Field>
              )}
            </FieldGroup>

            <DialogFooter className="mt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={loading}>{loading ? "Saving..." : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteConfirm?.open} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            Are you sure you want to delete the {deleteConfirm?.level === "cat" ? "category" : deleteConfirm?.level === "sub" ? "subcategory" : "sub-subcategory"} &quot;{deleteConfirm?.itemName}&quot;?
            <br />
            This action will soft-delete the item and its children.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)} disabled={loading}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={executeDelete} disabled={loading}>
              {loading ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
