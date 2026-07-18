"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Trash2,
  RotateCcw,
  Search,
  AlertTriangle,
  Clock,
  User,
  Bot,
  ListTodo,
  Flame,
  FolderTree,
  FileText,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  restoreTrashItem,
  permanentDeleteTrashItem,
  emptyAllTrash,
} from "@/app/(app)/trash/actions";

interface TrashClientProps {
  initialItems: any[];
}

const FILTER_CHIPS = [
  { id: "all", label: "All Items" },
  { id: "tasks", label: "Tasks" },
  { id: "habits", label: "Habits" },
  { id: "systems", label: "Systems" },
  { id: "categories", label: "Categories" },
];

export function TrashClient({ initialItems }: TrashClientProps) {
  const [items, setItems] = useState<any[]>(initialItems);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [emptyConfirmOpen, setEmptyConfirmOpen] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const filteredItems = items.filter((item) => {
    const matchesQuery = item.name_snapshot.toLowerCase().includes(query.toLowerCase());
    const matchesFilter = filter === "all" || item.entity_type === filter;
    return matchesQuery && matchesFilter;
  });

  const handleRestore = async (id: string, name: string) => {
    setLoadingId(id);
    try {
      const res = await restoreTrashItem(id, name);
      if (res.success) {
        toast.success(`Restored "${name}" to active workspace!`);
        setItems((prev) => prev.filter((i) => i.id !== id));
      } else {
        toast.error(res.error || "Failed to restore item");
      }
    } finally {
      setLoadingId(null);
    }
  };

  const handlePurge = async (id: string, name: string) => {
    setLoadingId(id);
    try {
      const res = await permanentDeleteTrashItem(id, name);
      if (res.success) {
        toast.success(`Permanently purged "${name}"`);
        setItems((prev) => prev.filter((i) => i.id !== id));
      } else {
        toast.error(res.error || "Failed to purge item");
      }
    } finally {
      setLoadingId(null);
    }
  };

  const handleEmptyAll = async () => {
    try {
      const res = await emptyAllTrash();
      if (res.success) {
        toast.success("Trash repository emptied");
        setItems([]);
        setEmptyConfirmOpen(false);
      } else {
        toast.error(res.error || "Failed to empty trash");
      }
    } catch {
      toast.error("Error emptying trash");
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Trash2 className="size-6 text-destructive" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Trash Repository</h1>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Soft-deleted entities are retained here with their snapshot names. Items automatically clean up after 90 days.
          </p>
        </div>

        {items.length > 0 && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setEmptyConfirmOpen(true)}
            className="gap-2 rounded-none text-xs font-semibold shrink-0"
          >
            <Trash2 className="size-3.5" />
            <span>Empty Trash ({items.length})</span>
          </Button>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
          <Input
            placeholder="Search deleted items by name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10 h-10 rounded-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-muted/60 rounded-none">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={cn(
                "px-3 py-1.5 rounded-none text-xs font-medium transition-all whitespace-nowrap",
                filter === chip.id
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 border rounded-none bg-card/40 text-center gap-3">
          <div className="size-12 rounded-none bg-muted flex items-center justify-center text-muted-foreground">
            <Trash2 className="size-6" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-base font-semibold text-foreground">Trash is Empty</span>
            <span className="text-xs text-muted-foreground max-w-sm">
              Any soft-deleted tasks, habits, or categories will appear here for 90 days before permanent cleanup.
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredItems.map((item) => {
            const daysRemaining = item.purge_at
              ? Math.max(0, Math.ceil((new Date(item.purge_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
              : 90;

            return (
              <div
                key={item.id}
                className="p-4 rounded-none border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors hover:border-primary/30"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="size-10 rounded-none bg-destructive/10 flex items-center justify-center text-destructive shrink-0">
                    {item.entity_type === "tasks" && <ListTodo className="size-5" />}
                    {item.entity_type === "habits" && <Flame className="size-5 text-amber-500" />}
                    {item.entity_type === "categories" && <FolderTree className="size-5" />}
                    {item.entity_type === "systems" && <ClipboardList className="size-5 text-sky-500" />}
                    {!["tasks", "habits", "categories", "systems"].includes(item.entity_type) && <FileText className="size-5" />}
                  </div>

                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground truncate">{item.name_snapshot}</span>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.2 rounded-none bg-muted font-bold text-muted-foreground">
                        {item.entity_type}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        {item.deleted_by === "ai" ? <Bot className="size-3.5 text-primary" /> : <User className="size-3.5" />}
                        Deleted by: <span className="font-semibold text-foreground capitalize">{item.deleted_by}</span>
                      </span>
                      {item.reason && <span>• Reason: {item.reason}</span>}
                      <span className="flex items-center gap-1 text-amber-600 font-mono">
                        <Clock className="size-3.5" /> Purges in {daysRemaining} days
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRestore(item.id, item.name_snapshot)}
                    disabled={loadingId === item.id}
                    className="gap-1.5 rounded-none text-xs font-semibold"
                  >
                    <RotateCcw className="size-3.5 text-primary" />
                    <span>Restore</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handlePurge(item.id, item.name_snapshot)}
                    disabled={loadingId === item.id}
                    className="text-xs text-muted-foreground hover:text-destructive rounded-none"
                  >
                    Purge Now
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty Confirmation Modal */}
      <Dialog open={emptyConfirmOpen} onOpenChange={setEmptyConfirmOpen}>
        <DialogContent className="max-w-md p-6 rounded-none">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <span>Empty All Trash?</span>
            </DialogTitle>
            <p className="text-xs text-muted-foreground pt-1">
              This will permanently purge all {items.length} items from Orbit. This action cannot be undone.
            </p>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button variant="ghost" onClick={() => setEmptyConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleEmptyAll} className="font-semibold">
              Permanently Empty Trash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
