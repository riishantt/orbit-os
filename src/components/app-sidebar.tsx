"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheck,
  ListTodo,
  Repeat,
  Sparkles,
  Newspaper,
  Trash2,
  Settings,
  LockKeyhole,
  StickyNote,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { title: "Daily Flow", url: "/", icon: CalendarCheck },
  { title: "Tasks", url: "/tasks", icon: ListTodo },
  { title: "Habits", url: "/habits", icon: Repeat },
  { title: "Notes", url: "/notes", icon: StickyNote },
  { title: "AI", url: "/ai", icon: Sparkles },
  { title: "Briefing", url: "/briefing", icon: Newspaper },
  { title: "Trash", url: "/trash", icon: Trash2 },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground font-semibold">
            O
          </div>
          <span className="font-semibold group-data-[collapsible=icon]:hidden">
            Orbit
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.url === "/" ? pathname === "/" : pathname.startsWith(item.url);
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      render={<Link href={item.url} />}
                      isActive={isActive}
                      tooltip={item.title}
                    >
                      <item.icon data-icon="inline-start" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <Button
          variant="ghost"
          className="justify-start group-data-[collapsible=icon]:justify-center"
          onClick={() => {
            fetch("/api/auth/lock", { method: "POST" }).then(() => {
              window.location.href = "/unlock";
            });
          }}
        >
          <LockKeyhole data-icon="inline-start" />
          <span className="group-data-[collapsible=icon]:hidden">Lock</span>
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
