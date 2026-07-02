"use client";

import { useState } from "react";
import { History, Search, User, Bot, Clock, Shield, ListTodo, Flame } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ActivityLogSettingsProps {
  initialEvents: any[];
}

const ACTOR_CHIPS = [
  { id: "all", label: "All Activity" },
  { id: "user", label: "User Mutations" },
  { id: "ai", label: "AI & System Actions" },
];

export function ActivityLogSettings({ initialEvents }: ActivityLogSettingsProps) {
  const [events] = useState<any[]>(initialEvents);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const filteredEvents = events.filter((e) => {
    const matchesQuery =
      e.summary.toLowerCase().includes(query.toLowerCase()) ||
      (e.action && e.action.toLowerCase().includes(query.toLowerCase()));
    const matchesActor = filter === "all" || e.actor === filter;
    return matchesQuery && matchesActor;
  });

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      {/* Header */}
      <div className="border-b pb-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <History className="size-5 text-primary" />
          <span>Activity Log & Audit Feed (§5.5 & §10)</span>
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Complete immutable audit history showing who changed what and when. Merges the Notification Center and Activity Log.
        </p>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
          <Input
            placeholder="Search activity summaries or actions..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10 h-10 rounded-xl"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-muted/60 rounded-xl">
          {ACTOR_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap",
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

      {/* Audit List */}
      {filteredEvents.length === 0 ? (
        <div className="py-12 border rounded-2xl text-center text-xs text-muted-foreground">
          No audit events match your selected filters.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredEvents.map((evt) => {
            const isAi = evt.actor === "ai";
            const timeAgo = new Date(evt.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const dateStr = new Date(evt.created_at).toLocaleDateString();

            return (
              <div
                key={evt.id}
                className="p-3.5 rounded-xl border bg-card flex items-center justify-between gap-4 transition-colors hover:border-primary/30"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={cn(
                      "size-9 rounded-xl flex items-center justify-center shrink-0",
                      isAi ? "bg-primary/10 text-primary" : "bg-muted text-foreground"
                    )}
                  >
                    {isAi ? <Bot className="size-4" /> : <User className="size-4" />}
                  </div>

                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-sm font-medium text-foreground truncate">{evt.summary}</span>
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono">
                      <span className="uppercase text-primary font-semibold">{evt.action}</span>
                      {evt.entity_type && <span>• Entity: {evt.entity_type}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0 text-xs text-muted-foreground font-mono">
                  <span>{timeAgo}</span>
                  <span className="text-[10px]">{dateStr}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
