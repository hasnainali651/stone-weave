"use client";

import React, { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Button } from "../ui/button";
import { cn } from "@/lib/utils";
import { Bot, Check, Compass, MessageSquareQuote } from "@/components/icons";
import { ChatMode } from "@/types/chat";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../ui/hover-card";

export interface ModeOption {
  id: ChatMode;
  name: string;
  tagline: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  badgeBg: string;
}

export const CHAT_MODES: ModeOption[] = [
  {
    id: "agent",
    name: "Agent",
    tagline: "Build & Execute",
    description: "Full AI code generator. Creates and modifies workspace files directly.",
    icon: Bot,
    accentColor: "text-emerald-500",
    badgeBg: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
  },
  {
    id: "plan",
    name: "Plan",
    tagline: "Architectural Spec",
    description: "Plans files, interfaces, and architecture for approval before writing code.",
    icon: Compass,
    accentColor: "text-blue-500",
    badgeBg: "bg-blue-500/10 border-blue-500/20 text-blue-400",
  },
  {
    id: "ask",
    name: "Ask",
    tagline: "Consultation & Q&A",
    description: "Explains code, answers questions, and debugs without changing any files.",
    icon: MessageSquareQuote,
    accentColor: "text-violet-500",
    badgeBg: "bg-violet-500/10 border-violet-500/20 text-violet-400",
  },
];

export interface ModeSelectorProps {
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  disabled?: boolean;
}

export function ModeSelector({
  mode,
  onModeChange,
  disabled = false,
}: ModeSelectorProps) {
  const [open, setOpen] = useState(false);

  const activeMode = CHAT_MODES.find((m) => m.id === mode) || CHAT_MODES[0];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          disabled={disabled}
          className={cn(
            "h-7 gap-1.5 px-2 text-xs font-medium rounded-lg transition-colors cursor-pointer",
            open && "bg-secondary",
          )}
          title={`Active mode: ${activeMode.name}`}
        >
          <span className="font-semibold text-foreground/90">{activeMode.name}</span>
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-32 p-1.5 rounded-xl bg-popover/95 backdrop-blur-md shadow-xl"
      >
        <div className="flex flex-col gap-1">
          {CHAT_MODES.map((option) => {
            const isSelected = option.id === mode;

            return (
              <HoverCard key={option.id} openDelay={200} closeDelay={100}>
                <HoverCardTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      onModeChange(option.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex items-center justify-between w-full py-1.5 px-2 rounded-md text-left transition-colors cursor-pointer",
                      isSelected
                        ? "bg-secondary text-foreground"
                        : "hover:bg-secondary/50 text-foreground/90",
                    )}
                  >
                    <span className="text-[13px] font-medium">
                      {option.name}
                    </span>
                    {isSelected && (
                      <Check className="size-3.5 text-primary shrink-0 ml-1.5" />
                    )}
                  </button>
                </HoverCardTrigger>
                <HoverCardContent side="right" align="start" className="w-56 p-2.5 text-xs">
                  <p className="font-semibold text-foreground mb-0.5">{option.name} — {option.tagline}</p>
                  <p className="text-muted-foreground leading-relaxed">{option.description}</p>
                </HoverCardContent>
              </HoverCard>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
