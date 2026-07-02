import { getTrashItems } from "@/app/(app)/trash/actions";
import { TrashClient } from "@/components/trash/trash-client";

export const metadata = {
  title: "Trash Repository | Orbit",
};

export default async function TrashPage() {
  const items = await getTrashItems();
  return <TrashClient initialItems={items} />;
}
