"use client";

import type { ComponentProps, ReactNode } from "react";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { cn } from "@/lib/utils";
import type { StreamEndReason } from "@/types/agent-events";

export interface ReasoningProps {
  title?: string;
  description?: string;
  status?: "running" | "error" | "pending";
  endReason?: StreamEndReason;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children?: ReactNode;
}

export function Reasoning({
  title,
  description,
  status,
  endReason,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
  children,
}: ReasoningProps) {
  const isStopped = endReason === "user_stopped";
  const resolvedTitle =
    title ?? (status === "running" ? "Thinking…" : "Thought");

  const titleClass = cn(
    "text-[13px]",
    status === "running" ? "font-medium text-foreground" : "font-normal",
    status === "error" && "font-medium text-destructive",
    isStopped && "text-muted-foreground",
  );

  const hasBody = Boolean(children);

  if (!hasBody) {
    return (
      <TraceLine status={status} className={className}>
        <TraceTitle className={titleClass}>{resolvedTitle}</TraceTitle>
        {description ? (
          <TraceDescription className="text-xs tabular-nums">
            {description}
          </TraceDescription>
        ) : null}
      </TraceLine>
    );
  }

  const body = (
    <>
      <TraceCollapsibleTrigger className="gap-2 text-left">
        <TraceTitle className={titleClass}>{resolvedTitle}</TraceTitle>
        {description ? (
          <TraceDescription className="text-xs tabular-nums">
            {description}
          </TraceDescription>
        ) : null}
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="pt-1 text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap break-words">
        {children}
      </TraceCollapsibleContent>
    </>
  );

  return (
    <TraceLine status={status} className={className}>
      {open !== undefined ? (
        <TraceCollapsible
          open={open}
          onOpenChange={onOpenChange ?? (() => {})}
          className="min-w-0 flex-1"
        >
          {body}
        </TraceCollapsible>
      ) : (
        <TraceCollapsible
          defaultOpen={defaultOpen}
          onOpenChange={onOpenChange}
          className="min-w-0 flex-1"
        >
          {body}
        </TraceCollapsible>
      )}
    </TraceLine>
  );
}

export type ReasoningTriggerProps = ComponentProps<typeof TraceCollapsibleTrigger>;
export type ReasoningContentProps = ComponentProps<typeof TraceCollapsibleContent>;
