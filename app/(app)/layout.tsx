"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BarChart3, LayoutDashboard, Menu, Settings, X } from "@/components/icons";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useState } from "react";
import Image from "next/image";
import { Separator } from "@/components/ui/separator";
import { UserButton } from "@clerk/nextjs";

const NAV_ITEM = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];
const AppLayout = ({ children }: Readonly<{ children: React.ReactNode }>) => {
  const PathName = usePathname();
  const [sidebarOpen, setSideBarOpen] = useState(false);

  const isFullScreen =
    PathName.startsWith("/project/") || PathName.startsWith("/preview/");
  if (isFullScreen) {
    return (
      <>
        <div className="flex h-screen flex-col bg-background text-foreground">
          {/* <div>RateLimitBanner</div> */}
          <div className="flex overflow-hidden flex-1">{children}</div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex h-screen bg-background text-foreground">
        {sidebarOpen && (
          <>
            <div
              className="flex inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
              onClick={() => setSideBarOpen(false)}
            >Close Sidebar</div>
          </>
        )}

        <aside
          className={cn(
            "fixed h-screen inset-y-0 left-0 z-50 flex w-55 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 md:static md:translate-x-0",
            sidebarOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-16 items-center justify-between px-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 select-none text-lg font-semibold tracking-tight text-sidebar-foreground hover:opacity-90 transition-opacity"
            >
              <Image
                loading="eager"
                src="/logo-no-bg.svg"
                alt="StoneWeave"
                width={32}
                height={32}
                className="size-7 object-contain"
                priority
              />
              <span>StoneWeave</span>
            </Link>
            <Button
              variant="ghost"
              size="icon-xs"
              className="md:hidden"
              onClick={() => setSideBarOpen(false)}
            >
              <X size={16} />
            </Button>
          </div>
          <Separator />

          <nav className="flex-1 space-y-1 px-3 py-4">
            {NAV_ITEM.map((item, i) => {
              const isActive = PathName === item.href;
              return (
                <Link
                  key={i}
                  href={item.href}
                  onClick={() => setSideBarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-sm px-3 py-2 text-sm transition-colors duration-150",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                  )}
                >
                  <item.icon size={22} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <Separator />
          <div className="flex items-center gap-3 py-3 px-4">
            <div className="size-4 shrink-0 flex items-center justify-center">
              <UserButton appearance={{ elements: { avatarBox: "size-4" } }} />
            </div>
            <span className="text-sm text-muted-foreground">Account</span>
          </div>
        </aside>

        <div className="flex flex-1 flex-col overflow-hidden">
          <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border px-3 md:hidden">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setSideBarOpen(true)}
            >
              <Menu size={16} />
            </Button>
            <span className="flex select-none items-center text-sm font-semibold">
              <Image src="/logo-no-bg.svg" alt="" width={40} height={40} />
              StoneWaves
            </span>
          </header>

          <main className="flex-1 overflow-y-auto animate-fade-in">
            {children}
          </main>
        </div>
      </div>
    </>
  );
};

export default AppLayout;
