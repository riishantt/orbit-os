"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowRight, ListTodo, Flame, FileText, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { searchEverything } from "@/app/(app)/ai/actions";

export function AskAiTab() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim() || loading) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await searchEverything(query, "all");
      setResults(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Sparkles className="size-5 text-primary" />
          <span>Ask AI & Natural Language Search</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Query your tasks, habits, and context notes across your entire system.
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
          <Input
            placeholder="e.g. 'chemistry revision', 'morning stretch', or 'react project'..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10 h-10 rounded-none"
          />
        </div>
        <Button type="submit" disabled={loading || !query.trim()} className="rounded-none px-5 gap-2 h-10">
          <span>{loading ? "Searching..." : "Query System"}</span>
        </Button>
      </form>

      {/* Results */}
      {searched && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase">
            {results.length} Matching Entities
          </span>
          {results.length === 0 ? (
            <div className="p-8 border rounded-none text-center text-xs text-muted-foreground">
              No tasks, habits, or notes matched your query. Try a different term or capture a new task.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => router.push(item.url)}
                className="flex items-center justify-between p-3.5 border rounded-none hover:bg-muted/50 text-left transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-9 rounded-none bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    {item.type === "task" && <ListTodo className="size-4" />}
                    {item.type === "habit" && <Flame className="size-4 text-amber-500" />}
                    {item.type === "note" && <FileText className="size-4" />}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold text-foreground truncate">{item.title}</span>
                    <span className="text-xs text-muted-foreground truncate">{item.subtitle}</span>
                  </div>
                </div>
                <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
