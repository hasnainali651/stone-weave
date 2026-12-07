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

export interface ToolProps {
  toolName?: string;
  title: string;
  description?: string;
  output?: string;
  status?: "running" | "error" | "pending";
  endReason?: StreamEndReason;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children?: ReactNode;
}

export function Tool({
  title,
  description,
  output,
  status,
  endReason,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
  children,
}: ToolProps) {
  const isStopped = endReason === "user_stopped";
  const hasContent = Boolean(output?.trim()) || Boolean(children);

  const titleClass = cn(
    "text-[13px]",
    status === "running" ? "font-medium text-foreground" : "font-normal",
    status === "error" && "font-medium text-destructive",
    isStopped && "text-muted-foreground",
  );

  if (!hasContent) {
    return (
      <TraceLine status={status} className={className}>
        <TraceTitle className={titleClass}>{title}</TraceTitle>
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
        <TraceTitle className={titleClass}>{title}</TraceTitle>
        {description ? (
          <TraceDescription className="text-xs tabular-nums">
            {description}
          </TraceDescription>
        ) : null}
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="pt-1">
        {output ? (
          <div className="whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground">
            {output}
          </div>
        ) : null}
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

export type ToolHeaderProps = ComponentProps<typeof TraceCollapsibleTrigger>;
export type ToolContentProps = ComponentProps<typeof TraceCollapsibleContent>;
