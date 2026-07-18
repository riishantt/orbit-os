"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { Palette, Sun, Moon, Monitor, Minimize2, Maximize2 } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");

  useEffect(() => {
    setMounted(true);
    const storedDensity = localStorage.getItem("orbit-density") as "comfortable" | "compact" | null;
    if (storedDensity === "compact" || storedDensity === "comfortable") {
      setDensity(storedDensity);
      document.documentElement.setAttribute("data-density", storedDensity);
    } else {
      const attr = document.documentElement.getAttribute("data-density");
      if (attr === "compact" || attr === "comfortable") {
        setDensity(attr as any);
      }
    }
  }, []);

  const handleDensityChange = (newDensity: "comfortable" | "compact") => {
    setDensity(newDensity);
    localStorage.setItem("orbit-density", newDensity);
    document.documentElement.setAttribute("data-density", newDensity);
  };

  return (
    <div className="flex flex-col gap-8 max-w-2xl">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Palette className="size-5 text-primary" />
          <span>Appearance & Interface</span>
        </h3>
        <p className="text-sm text-muted-foreground">
          Customize how Orbit looks and feels across your devices.
        </p>
      </div>

      {/* Theme Selector */}
      <div className="flex flex-col gap-4 border rounded-none p-4 bg-card">
        <div>
          <h4 className="font-semibold text-sm">Theme Mode</h4>
          <p className="text-xs text-muted-foreground">
            Select your preferred color scheme or sync with your system preferences.
          </p>
        </div>

        {mounted ? (
          <RadioGroup
            value={theme || "system"}
            onValueChange={(val) => setTheme(val as string)}
            className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2"
          >
            <label
              htmlFor="theme-light"
              className={cn(
                "flex flex-col justify-between rounded-none border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer transition-all",
                theme === "light" && "border-primary bg-accent/30 shadow-sm"
              )}
            >
              <div className="flex w-full items-center justify-between mb-3">
                <Sun className="size-5 text-amber-500" />
                <RadioGroupItem value="light" id="theme-light" />
              </div>
              <div className="w-full text-left">
                <span className="block text-sm font-semibold">Light</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Clean, bright daytime interface
                </span>
              </div>
            </label>

            <label
              htmlFor="theme-dark"
              className={cn(
                "flex flex-col justify-between rounded-none border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer transition-all",
                theme === "dark" && "border-primary bg-accent/30 shadow-sm"
              )}
            >
              <div className="flex w-full items-center justify-between mb-3">
                <Moon className="size-5 text-indigo-400" />
                <RadioGroupItem value="dark" id="theme-dark" />
              </div>
              <div className="w-full text-left">
                <span className="block text-sm font-semibold">Dark</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Easy on the eyes for low light
                </span>
              </div>
            </label>

            <label
              htmlFor="theme-system"
              className={cn(
                "flex flex-col justify-between rounded-none border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer transition-all",
                theme === "system" && "border-primary bg-accent/30 shadow-sm"
              )}
            >
              <div className="flex w-full items-center justify-between mb-3">
                <Monitor className="size-5 text-muted-foreground" />
                <RadioGroupItem value="system" id="theme-system" />
              </div>
              <div className="w-full text-left">
                <span className="block text-sm font-semibold">System</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Follow OS operating mode
                </span>
              </div>
            </label>
          </RadioGroup>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-none border-2 border-muted bg-popover/50 animate-pulse"
              />
            ))}
          </div>
        )}
      </div>

      {/* Density Selector */}
      <div className="flex flex-col gap-4 border rounded-none p-4 bg-card">
        <div>
          <h4 className="font-semibold text-sm">Interface Density</h4>
          <p className="text-xs text-muted-foreground">
            Adjust the vertical spacing and padding of rows and cards.
          </p>
        </div>

        <RadioGroup
          value={density}
          onValueChange={(val) => handleDensityChange(val as "comfortable" | "compact")}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2"
        >
          <label
            htmlFor="density-comfortable"
            className={cn(
              "flex flex-col justify-between rounded-none border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer transition-all",
              density === "comfortable" && "border-primary bg-accent/30 shadow-sm"
            )}
          >
            <div className="flex w-full items-center justify-between mb-3">
              <Maximize2 className="size-5 text-primary" />
              <RadioGroupItem value="comfortable" id="density-comfortable" />
            </div>
            <div className="w-full text-left">
              <span className="block text-sm font-semibold">Comfortable</span>
              <span className="block text-xs text-muted-foreground mt-0.5">
                Standard breathing room and touch targets
              </span>
            </div>
          </label>

          <label
            htmlFor="density-compact"
            className={cn(
              "flex flex-col justify-between rounded-none border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer transition-all",
              density === "compact" && "border-primary bg-accent/30 shadow-sm"
            )}
          >
            <div className="flex w-full items-center justify-between mb-3">
              <Minimize2 className="size-5 text-primary" />
              <RadioGroupItem value="compact" id="density-compact" />
            </div>
            <div className="w-full text-left">
              <span className="block text-sm font-semibold">Compact</span>
              <span className="block text-xs text-muted-foreground mt-0.5">
                Dense layout showing more items on screen
              </span>
            </div>
          </label>
        </RadioGroup>
      </div>
    </div>
  );
}
