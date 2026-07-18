"use client";

import { useState, Suspense, use } from "react";
import {
  FolderTree,
  Shield,
  Sparkles,
  Palette,
  Settings as SettingsIcon,
  Bot,
  Plug,
  Bell,
  Brain,
  LayoutDashboard,
  History,
  HardDriveDownload,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Empty } from "@/components/ui/empty";
import { CategoriesSettings } from "@/components/settings/categories-settings";
import { SecuritySettings } from "@/components/settings/security-settings";
import { OrbitPhilosophy } from "@/components/settings/orbit-philosophy";
import { AISettings } from "@/components/settings/ai-settings";
import { IntegrationsSettings } from "@/components/settings/integrations-settings";
import { MemorySettings } from "@/components/settings/memory-settings";
import { DashboardSettings } from "@/components/settings/dashboard-settings";
import { ActivityLogSettings } from "@/components/settings/activity-log-settings";
import { NotificationsSettings } from "@/components/settings/notifications-settings";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { GeneralSettings } from "@/components/settings/general-settings";
import { BackupSettings } from "@/components/settings/backup-settings";
import type { CategoryTreeItem } from "@/app/(app)/tasks/actions";
import type { SystemStats } from "@/app/(app)/settings/integrations-actions";

interface SettingsClientProps {
  categoryTreePromise: Promise<CategoryTreeItem[]>;
  integrationsDataPromise: Promise<{ settings: any; stats: SystemStats; recentErrors: any[] }>;
  memoriesPromise: Promise<any[]>;
  goalsPromise: Promise<any[]>;
  eventsPromise: Promise<any[]>;
  overviewPromise: Promise<any>;
  subscriptionsPromise: Promise<any[]>;
  initialTab?: string;
}

interface TabItem {
  id: string;
  label: string;
  icon: any;
  phase?: string;
}

const TABS: TabItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "activity", label: "Activity Log", icon: History },
  { id: "categories", label: "Categories", icon: FolderTree },
  { id: "security", label: "Security & PIN", icon: Shield },
  { id: "philosophy", label: "Orbit Philosophy", icon: Sparkles },
  { id: "ai", label: "AI Configuration", icon: Bot },
  { id: "integrations", label: "Integrations & Health", icon: Plug },
  { id: "memory", label: "AI Memory & Goals", icon: Brain },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "general", label: "General", icon: SettingsIcon },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "backup", label: "Backup & Export", icon: HardDriveDownload },
];

function TabFallback() {
  return (
    <div className="flex justify-center items-center py-20 text-muted-foreground">
      <Loader2 className="size-6 animate-spin" />
    </div>
  );
}

function DashboardTabWrapper({ overviewPromise, onNavigateToActivity }: { overviewPromise: Promise<any>; onNavigateToActivity: () => void }) {
  const overview = use(overviewPromise);
  return <DashboardSettings overview={overview} onNavigateToActivity={onNavigateToActivity} />;
}

function ActivityLogTabWrapper({ eventsPromise }: { eventsPromise: Promise<any[]> }) {
  const events = use(eventsPromise);
  return <ActivityLogSettings initialEvents={events} />;
}

function CategoriesTabWrapper({ categoryTreePromise }: { categoryTreePromise: Promise<CategoryTreeItem[]> }) {
  const tree = use(categoryTreePromise);
  return <CategoriesSettings initialTree={tree} />;
}

function AITabWrapper({ integrationsDataPromise }: { integrationsDataPromise: Promise<{ settings: any }> }) {
  const data = use(integrationsDataPromise);
  return <AISettings initialSettings={data.settings} />;
}

function IntegrationsTabWrapper({ integrationsDataPromise }: { integrationsDataPromise: Promise<{ settings: any; stats: SystemStats; recentErrors: any[] }> }) {
  const data = use(integrationsDataPromise);
  return (
    <IntegrationsSettings
      initialSettings={data.settings}
      initialStats={data.stats}
      initialErrors={data.recentErrors}
    />
  );
}

function MemoryTabWrapper({ memoriesPromise, goalsPromise }: { memoriesPromise: Promise<any[]>; goalsPromise: Promise<any[]> }) {
  const memories = use(memoriesPromise);
  const goals = use(goalsPromise);
  return <MemorySettings initialMemories={memories} initialGoals={goals} />;
}

function NotificationsTabWrapper({ subscriptionsPromise, integrationsDataPromise }: { subscriptionsPromise: Promise<any[]>; integrationsDataPromise: Promise<{ settings: any }> }) {
  const subs = use(subscriptionsPromise);
  const data = use(integrationsDataPromise);
  return <NotificationsSettings initialSubscriptions={subs} initialSettings={data.settings} />;
}

export function SettingsClient({
  categoryTreePromise,
  integrationsDataPromise,
  memoriesPromise,
  goalsPromise,
  eventsPromise,
  overviewPromise,
  subscriptionsPromise,
  initialTab,
}: SettingsClientProps) {
  const initialActiveTab = TABS.some((tab) => tab.id === initialTab)
    ? initialTab
    : "notifications";
  const [activeTab, setActiveTab] = useState(initialActiveTab || "notifications");

  return (
    <div className="flex flex-col md:flex-row gap-8 p-4 md:p-6 max-w-7xl mx-auto">
      <aside className="w-full md:w-64 shrink-0 flex flex-col gap-1 border-b md:border-b-0 md:border-r pr-0 md:pr-4 pb-4 md:pb-0 overflow-x-auto">
        <h2 className="text-xl font-bold px-3 pb-2 text-foreground">Settings</h2>
        <nav className="flex md:flex-col gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center justify-between gap-3 px-3 py-2 rounded-none text-sm font-medium transition-colors whitespace-nowrap md:whitespace-normal",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="size-4 shrink-0" />
                  <span>{tab.label}</span>
                </div>
                {tab.phase ? (
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.2 rounded font-mono hidden lg:inline-block",
                      isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {tab.phase}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 min-w-0">
        <Suspense fallback={<TabFallback />}>
          {activeTab === "dashboard" && (
            <DashboardTabWrapper
              overviewPromise={overviewPromise}
              onNavigateToActivity={() => setActiveTab("activity")}
            />
          )}
          {activeTab === "activity" && <ActivityLogTabWrapper eventsPromise={eventsPromise} />}
          {activeTab === "categories" && <CategoriesTabWrapper categoryTreePromise={categoryTreePromise} />}
          {activeTab === "security" && <SecuritySettings />}
          {activeTab === "philosophy" && <OrbitPhilosophy />}
          {activeTab === "ai" && <AITabWrapper integrationsDataPromise={integrationsDataPromise} />}
          {activeTab === "integrations" && <IntegrationsTabWrapper integrationsDataPromise={integrationsDataPromise} />}
          {activeTab === "memory" && <MemoryTabWrapper memoriesPromise={memoriesPromise} goalsPromise={goalsPromise} />}
          {activeTab === "notifications" && (
            <NotificationsTabWrapper
              subscriptionsPromise={subscriptionsPromise}
              integrationsDataPromise={integrationsDataPromise}
            />
          )}
          {activeTab === "appearance" && <AppearanceSettings />}
          {activeTab === "general" && (
            <GeneralSettings onNavigateToSecurity={() => setActiveTab("security")} />
          )}
          {activeTab === "backup" && <BackupSettings />}

          {activeTab !== "dashboard" &&
            activeTab !== "activity" &&
            activeTab !== "categories" &&
            activeTab !== "security" &&
            activeTab !== "philosophy" &&
            activeTab !== "ai" &&
            activeTab !== "integrations" &&
            activeTab !== "memory" &&
            activeTab !== "notifications" &&
            activeTab !== "appearance" &&
            activeTab !== "backup" &&
            activeTab !== "general" && (
              <Empty className="py-20 border rounded-none bg-card/40">
                <div className="flex flex-col items-center text-center gap-2 max-w-sm">
                  <h3 className="font-semibold text-lg text-foreground">
                    {TABS.find((t) => t.id === activeTab)?.label}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    This configuration section will be fully unlocked in{" "}
                    <span className="font-semibold text-foreground">
                      {TABS.find((t) => t.id === activeTab)?.phase}
                    </span>
                    .
                  </p>
                </div>
              </Empty>
            )}
        </Suspense>
      </main>
    </div>
  );
}
