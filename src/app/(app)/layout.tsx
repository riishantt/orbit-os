import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { GlobalCommandPalette } from "@/components/command-palette/command-palette";
import { OfflineStatus } from "@/components/pwa/offline-status";
import { getCategoryTree } from "@/app/(app)/tasks/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const categories = await getCategoryTree();

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-4 pt-[env(safe-area-inset-top)] md:pt-0">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ml-1 size-10 md:size-7" />
            <Separator orientation="vertical" className="mr-2 h-4" />
          </div>
          <GlobalCommandPalette categories={categories} />
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:p-6 md:pb-6">{children}</div>
        <OfflineStatus />
      </SidebarInset>
    </SidebarProvider>
  );
}
