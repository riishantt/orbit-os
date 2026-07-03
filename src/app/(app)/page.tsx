import { getDailyFlowData } from "@/app/(app)/daily-flow-actions";
import { DailyFlowClient } from "@/components/daily-flow/daily-flow-client";
import { toDateString } from "@/lib/time-blocks";

export const metadata = {
  title: "Daily Flow | Orbit",
};

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };

export default async function DailyFlowPage(props: Props) {
  const params = await props.searchParams;
  const date = typeof params.date === "string" ? params.date : toDateString();
  const data = await getDailyFlowData(date);
  return <DailyFlowClient initialData={data} currentDate={date} />;
}
