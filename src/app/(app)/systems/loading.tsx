import { Skeleton } from "@/components/ui/skeleton";
import { ClipboardList } from "lucide-react";

export default function SystemsLoading() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="size-6 text-primary" />
            <Skeleton className="h-8 w-40" />
          </div>
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-10 w-32 rounded-none" />
      </div>

      {/* Grid skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="p-5 border rounded-none bg-card flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-full" />
            </div>
            <div className="flex flex-col gap-3.5 my-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <Skeleton className="size-4 rounded" />
                  <Skeleton className="h-4 flex-1" />
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-border/40">
              <Skeleton className="h-4 w-24" />
              <div className="flex gap-2">
                <Skeleton className="size-8 rounded-none" />
                <Skeleton className="size-8 rounded-none" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
