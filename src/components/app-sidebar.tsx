"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  CalendarCheck,
  ListTodo,
  Repeat,
  Sparkles,
  Newspaper,
  Trash2,
  Settings,
  LockKeyhole,
  Sun,
  Moon,
  Monitor,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="pt-[max(0.5rem,env(safe-area-inset-top))] md:pt-2">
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
                      className="min-h-11 md:min-h-8"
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
      <SidebarFooter className="pb-[max(0.5rem,env(safe-area-inset-bottom))] md:pb-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="justify-start group-data-[collapsible=icon]:justify-center w-full"
              />
            }
          >
            <Sun className="dark:hidden" data-icon="inline-start" />
            <Moon className="hidden dark:block" data-icon="inline-start" />
            <span className="group-data-[collapsible=icon]:hidden capitalize">
              Theme{mounted && theme ? `: ${theme}` : ""}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40">
            <DropdownMenuItem onClick={() => setTheme("light")}>
              <Sun className="mr-2 size-4" />
              <span>Light</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("dark")}>
              <Moon className="mr-2 size-4" />
              <span>Dark</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("system")}>
              <Monitor className="mr-2 size-4" />
              <span>System</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="ghost"
          className="min-h-11 md:min-h-8 justify-start group-data-[collapsible=icon]:justify-center"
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
