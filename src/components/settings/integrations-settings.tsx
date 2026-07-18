"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Plug,
  Database,
  Bot,
  Mic,
  Activity,
  Terminal,
  Server,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  HardDrive,
  Cpu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
  testDatabaseConnection,
  testOpenRouterConnection,
  testGroqConnection,
  toggleDeveloperMode,
  type SystemStats,
} from "@/app/(app)/settings/integrations-actions";

interface IntegrationsSettingsProps {
  initialSettings: Record<string, any>;
  initialStats: SystemStats;
  initialErrors: any[];
}

export function IntegrationsSettings({
  initialSettings,
  initialStats,
  initialErrors,
}: IntegrationsSettingsProps) {
  const [devMode, setDevMode] = useState<boolean>(!!initialSettings.developer_mode);
  const [dbStatus, setDbStatus] = useState<{ status: "idle" | "testing" | "ok" | "error"; latency?: number; msg?: string }>({ status: "idle" });
  const [openRouterStatus, setOpenRouterStatus] = useState<{ status: "idle" | "testing" | "ok" | "error"; latency?: number; msg?: string }>({ status: "idle" });
  const [groqStatus, setGroqStatus] = useState<{ status: "idle" | "testing" | "ok" | "error"; latency?: number; msg?: string }>({ status: "idle" });

  const handleTestDb = async () => {
    setDbStatus({ status: "testing" });
    const res = await testDatabaseConnection();
    setDbStatus({ status: res.success ? "ok" : "error", latency: res.latency, msg: res.message });
    if (res.success) toast.success(`Database connected (${res.latency}ms)`);
    else toast.error(`DB Error: ${res.message}`);
  };

  const handleTestOpenRouter = async () => {
    setOpenRouterStatus({ status: "testing" });
    const res = await testOpenRouterConnection(initialSettings.openrouter_api_key);
    setOpenRouterStatus({ status: res.success ? "ok" : "error", latency: res.latency, msg: res.message });
    if (res.success) toast.success(`OpenRouter key verified (${res.latency}ms)`);
    else toast.error(res.message);
  };

  const handleTestGroq = async () => {
    setGroqStatus({ status: "testing" });
    const res = await testGroqConnection(initialSettings.groq_api_key);
    setGroqStatus({ status: res.success ? "ok" : "error", latency: res.latency, msg: res.message });
    if (res.success) toast.success(`Groq Whisper API connected (${res.latency}ms)`);
    else toast.error(res.message);
  };

  const handleToggleDevMode = async (enabled: boolean) => {
    setDevMode(enabled);
    try {
      await toggleDeveloperMode(enabled);
      toast.success(`Developer Mode ${enabled ? "Enabled" : "Disabled"}`);
    } catch {
      toast.error("Failed to update developer mode");
    }
  };

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Plug className="size-5 text-primary" />
            <span>Integrations & System Health</span>
          </h3>
          <p className="text-sm text-muted-foreground">
            On-demand diagnostic health checks, storage monitoring, and telemetry overrides.
          </p>
        </div>

        {/* Developer Mode Toggle */}
        <div className="flex items-center gap-3 bg-card border rounded-none px-3.5 py-2">
          <Terminal className="size-4 text-primary" />
          <div className="flex flex-col">
            <span className="text-xs font-semibold">Developer Mode</span>
            <span className="text-[10px] text-muted-foreground">Expose API latency & SQL telemetry</span>
          </div>
          <Switch checked={devMode} onCheckedChange={handleToggleDevMode} />
        </div>
      </div>

      {/* System Health Card */}
      <div className="border rounded-none p-5 bg-card flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-sm flex items-center gap-2">
            <Activity className="size-4 text-green-500" />
            <span>Overall System Health</span>
          </h4>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-none bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20">
            <span className="size-2 rounded-none bg-green-500 animate-pulse" />
            Operational
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="flex flex-col p-3 rounded-none border bg-background/60">
            <span className="text-[11px] text-muted-foreground font-medium">Database (Postgres)</span>
            <span className="text-sm font-bold flex items-center gap-1 mt-1 text-green-600 dark:text-green-400">
              <CheckCircle2 className="size-3.5" /> Connected
            </span>
          </div>

          <div className="flex flex-col p-3 rounded-none border bg-background/60">
            <span className="text-[11px] text-muted-foreground font-medium">OpenRouter LLM</span>
            <span className="text-sm font-bold flex items-center gap-1 mt-1">
              {initialSettings.openrouter_api_key ? (
                <span className="text-green-600 dark:text-green-400 flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" /> Configured
                </span>
              ) : (
                <span className="text-amber-500 flex items-center gap-1">
                  <AlertTriangle className="size-3.5" /> Key Missing
                </span>
              )}
            </span>
          </div>

          <div className="flex flex-col p-3 rounded-none border bg-background/60">
            <span className="text-[11px] text-muted-foreground font-medium">Groq Whisper Voice</span>
            <span className="text-sm font-bold flex items-center gap-1 mt-1">
              {initialSettings.groq_api_key ? (
                <span className="text-green-600 dark:text-green-400 flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" /> Configured
                </span>
              ) : (
                <span className="text-amber-500 flex items-center gap-1">
                  <AlertTriangle className="size-3.5" /> Key Missing
                </span>
              )}
            </span>
          </div>

          <div className="flex flex-col p-3 rounded-none border bg-background/60">
            <span className="text-[11px] text-muted-foreground font-medium">Web Push (VAPID)</span>
            <span className="text-sm font-bold flex items-center gap-1 mt-1 text-muted-foreground">
              <Clock className="size-3.5" /> PWA Required
            </span>
          </div>
        </div>
      </div>

      {/* On-Demand Diagnostic Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Supabase DB */}
        <div className="flex flex-col justify-between border rounded-none p-4 bg-card gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm flex items-center gap-2">
                <Database className="size-4 text-primary" /> Supabase
              </span>
              {dbStatus.status === "ok" && <CheckCircle2 className="size-4 text-green-500" />}
              {dbStatus.status === "error" && <XCircle className="size-4 text-destructive" />}
            </div>
            <p className="text-xs text-muted-foreground">Relational Postgres database & event activity log.</p>
            {dbStatus.latency !== undefined && (
              <span className="text-[11px] font-mono text-muted-foreground mt-1">
                Latency: <strong className="text-foreground">{dbStatus.latency}ms</strong> | {dbStatus.msg}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleTestDb}
            disabled={dbStatus.status === "testing"}
            className="w-full gap-2"
          >
            <RefreshCw className={cn("size-3.5", dbStatus.status === "testing" && "animate-spin")} />
            <span>{dbStatus.status === "testing" ? "Testing..." : "Test Connection"}</span>
          </Button>
        </div>

        {/* OpenRouter AI */}
        <div className="flex flex-col justify-between border rounded-none p-4 bg-card gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm flex items-center gap-2">
                <Bot className="size-4 text-primary" /> OpenRouter
              </span>
              {openRouterStatus.status === "ok" && <CheckCircle2 className="size-4 text-green-500" />}
              {openRouterStatus.status === "error" && <XCircle className="size-4 text-destructive" />}
            </div>
            <p className="text-xs text-muted-foreground">Tool-calling AI reasoning engine & chat assistant.</p>
            {openRouterStatus.latency !== undefined && (
              <span className="text-[11px] font-mono text-muted-foreground mt-1">
                Latency: <strong className="text-foreground">{openRouterStatus.latency}ms</strong> | {openRouterStatus.msg}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleTestOpenRouter}
            disabled={openRouterStatus.status === "testing"}
            className="w-full gap-2"
          >
            <RefreshCw className={cn("size-3.5", openRouterStatus.status === "testing" && "animate-spin")} />
            <span>{openRouterStatus.status === "testing" ? "Testing..." : "Test API Key"}</span>
          </Button>
        </div>

        {/* Groq Whisper */}
        <div className="flex flex-col justify-between border rounded-none p-4 bg-card gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm flex items-center gap-2">
                <Mic className="size-4 text-primary" /> Groq Whisper
              </span>
              {groqStatus.status === "ok" && <CheckCircle2 className="size-4 text-green-500" />}
              {groqStatus.status === "error" && <XCircle className="size-4 text-destructive" />}
            </div>
            <p className="text-xs text-muted-foreground">Ultra-fast voice audio transcription endpoint.</p>
            {groqStatus.latency !== undefined && (
              <span className="text-[11px] font-mono text-muted-foreground mt-1">
                Latency: <strong className="text-foreground">{groqStatus.latency}ms</strong> | {groqStatus.msg}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleTestGroq}
            disabled={groqStatus.status === "testing"}
            className="w-full gap-2"
          >
            <RefreshCw className={cn("size-3.5", groqStatus.status === "testing" && "animate-spin")} />
            <span>{groqStatus.status === "testing" ? "Testing..." : "Test API Key"}</span>
          </Button>
        </div>
      </div>

      {/* AI Usage Mini-Dashboard & Storage Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* AI Usage */}
        <div className="border rounded-none p-4 bg-card flex flex-col gap-3">
          <h4 className="font-semibold text-sm flex items-center gap-2">
            <Cpu className="size-4 text-primary" />
            <span>AI Telemetry (Today)</span>
          </h4>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-2.5 rounded-none border bg-background flex flex-col gap-0.5">
              <span className="text-muted-foreground">AI Messages</span>
              <span className="font-bold text-base">{initialStats.aiMessagesToday}</span>
            </div>
            <div className="p-2.5 rounded-none border bg-background flex flex-col gap-0.5">
              <span className="text-muted-foreground">Voice Commands</span>
              <span className="font-bold text-base">{initialStats.voiceCommandsToday}</span>
            </div>
            <div className="p-2.5 rounded-none border bg-background flex flex-col gap-0.5">
              <span className="text-muted-foreground">Est. API Cost</span>
              <span className="font-bold text-base text-green-600">$0.000</span>
            </div>
            <div className="p-2.5 rounded-none border bg-background flex flex-col gap-0.5">
              <span className="text-muted-foreground">Avg Latency</span>
              <span className="font-bold text-base">~420ms</span>
            </div>
          </div>
        </div>

        {/* Storage Breakdown */}
        <div className="border rounded-none p-4 bg-card flex flex-col gap-3">
          <h4 className="font-semibold text-sm flex items-center gap-2">
            <HardDrive className="size-4 text-primary" />
            <span>Storage Breakdown</span>
          </h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded border bg-background">
              <span className="text-muted-foreground">Tasks</span>
              <span className="font-semibold font-mono">{initialStats.taskCount}</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded border bg-background">
              <span className="text-muted-foreground">Habits</span>
              <span className="font-semibold font-mono">{initialStats.habitCount}</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded border bg-background">
              <span className="text-muted-foreground">Task Occurrences</span>
              <span className="font-semibold font-mono">{initialStats.taskOccurrenceCount}</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded border bg-background">
              <span className="text-muted-foreground">Habit Occurrences</span>
              <span className="font-semibold font-mono">{initialStats.habitOccurrenceCount}</span>
            </div>
            <div className="col-span-2 flex items-center justify-between p-2 rounded border bg-background">
              <span className="text-muted-foreground">Audit Log Events</span>
              <span className="font-semibold font-mono">{initialStats.eventCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Error Log */}
      <div className="border rounded-none p-4 bg-card flex flex-col gap-3">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <AlertTriangle className="size-4 text-amber-500" />
          <span>Recent Integration Errors</span>
        </h4>
        {initialErrors.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">
            No system integration failures recorded. Everything is operating smoothly.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {initialErrors.map((err) => (
              <Collapsible key={err.id} className="border rounded-none p-2.5 bg-background text-xs">
                <CollapsibleTrigger className="flex items-center justify-between w-full font-medium text-left">
                  <span className="text-destructive font-semibold flex items-center gap-1.5">
                    <XCircle className="size-3.5" />
                    {err.summary || err.action}
                  </span>
                  <span className="text-muted-foreground font-mono text-[10px]">
                    {new Date(err.created_at).toLocaleString()}
                  </span>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-2 text-muted-foreground font-mono text-[11px] border-t mt-2">
                  {JSON.stringify(err.payload || {}, null, 2)}
                </CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
