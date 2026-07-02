"use client";

import { useEffect, useState } from "react";
import { WifiOff, CloudOff } from "lucide-react";

export function OfflineStatus() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    // Register Service Worker
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    if (typeof window !== "undefined") {
      setIsOffline(!navigator.onLine);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      }
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-destructive text-destructive-foreground font-semibold text-xs shadow-lg border border-destructive-foreground/20">
        <WifiOff className="size-4 animate-pulse shrink-0" />
        <span>Offline Mode — AI chat & voice unavailable (§12)</span>
      </div>
    </div>
  );
}
