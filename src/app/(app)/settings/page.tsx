import { getCategoryTree } from "@/app/(app)/tasks/actions";
import { getIntegrationsData } from "@/app/(app)/settings/integrations-actions";
import { getMemories, getGoals } from "@/app/(app)/settings/memory-actions";
import { getEvents, getDashboardOverviewData } from "@/app/(app)/settings/activity-actions";
import { getNotificationSubscriptions } from "@/app/(app)/settings/notifications-actions";
import { SettingsClient } from "@/components/settings/settings-client";

export const metadata = {
  title: "Settings | Orbit",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  
  const categoryTreePromise = getCategoryTree();
  const integrationsDataPromise = getIntegrationsData();
  const memoriesPromise = getMemories();
  const goalsPromise = getGoals();
  const eventsPromise = getEvents(50);
  const overviewPromise = getDashboardOverviewData();
  const subscriptionsPromise = getNotificationSubscriptions();

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      <SettingsClient
        categoryTreePromise={categoryTreePromise}
        integrationsDataPromise={integrationsDataPromise}
        memoriesPromise={memoriesPromise}
        goalsPromise={goalsPromise}
        eventsPromise={eventsPromise}
        overviewPromise={overviewPromise}
        subscriptionsPromise={subscriptionsPromise}
        initialTab={resolvedSearchParams?.tab}
      />
    </div>
  );
}
