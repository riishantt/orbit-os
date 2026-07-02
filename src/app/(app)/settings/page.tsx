import { getCategoryTree } from "@/app/(app)/tasks/actions";
import { getIntegrationsData } from "@/app/(app)/settings/integrations-actions";
import { getMemories, getGoals } from "@/app/(app)/settings/memory-actions";
import { getEvents, getDashboardOverviewData } from "@/app/(app)/settings/activity-actions";
import { getNotificationSubscriptions } from "@/app/(app)/settings/notifications-actions";
import { SettingsClient } from "@/components/settings/settings-client";

export const metadata = {
  title: "Settings | Orbit",
};

export default async function SettingsPage() {
  const [categoryTree, integrationsData, memories, goals, events, overview, subscriptions] = await Promise.all([
    getCategoryTree(),
    getIntegrationsData(),
    getMemories(),
    getGoals(),
    getEvents(50),
    getDashboardOverviewData(),
    getNotificationSubscriptions(),
  ]);

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      <SettingsClient
        categoryTree={categoryTree}
        initialSettings={integrationsData.settings}
        initialStats={integrationsData.stats}
        initialErrors={integrationsData.recentErrors}
        initialMemories={memories}
        initialGoals={goals}
        initialEvents={events}
        initialOverview={overview}
        initialSubscriptions={subscriptions}
      />
    </div>
  );
}
