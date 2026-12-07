"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Code2, Eye, History } from "@/components/icons";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { selectActiveTab, setActiveTab } from "@/lib/store/slices/editorSlice";

export type EditorTabValue = "preview" | "code" | "history";

export interface EditorTabsProps {
  activeTab?: EditorTabValue;
  onTabChange?: (tab: EditorTabValue) => void;
}

const TABS = [
  { value: "preview" as const, label: "Preview", icon: Eye },
  { value: "code" as const, label: "Code", icon: Code2 },
  { value: "history" as const, label: "History", icon: History },
] as const;

export function EditorTabs({ activeTab: propActiveTab, onTabChange: propOnTabChange }: EditorTabsProps) {
  const dispatch = useAppDispatch();
  const reduxActiveTab = useAppSelector(selectActiveTab);

  const active = propActiveTab ?? reduxActiveTab;
  const handleTabChange = propOnTabChange ?? ((tab: EditorTabValue) => dispatch(setActiveTab(tab)));

  return (
    <div className="flex items-center gap-1 rounded-lg bg-secondary/50 p-1">
      {TABS.map((tab) => {
        const isActive = active === tab.value;
        return (
          <button
            title={tab.label}
            key={tab.value}
            onClick={() => handleTabChange(tab.value)}
            className={cn(
              "flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150",
              isActive
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <tab.icon className="size-3.5" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
