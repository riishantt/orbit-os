import { getDailyFlowData } from "@/app/(app)/daily-flow-actions";
import { DailyFlowClient } from "@/components/daily-flow/daily-flow-client";

export const metadata = {
  title: "Daily Flow | Orbit",
};

export default async function DailyFlowPage() {
  const data = await getDailyFlowData();
  return <DailyFlowClient initialData={data} />;
}
