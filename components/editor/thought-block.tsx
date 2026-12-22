"use client";

import React from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { TraceLine, TraceTitle } from "@/components/ui/trace";
import { cn } from "@/lib/utils";
import type { ThoughtDisplayBlock } from "@/types/message-parts";

export interface ThoughtBlockProps {
  block: ThoughtDisplayBlock;
  className?: string;
}

/**
 * Icon-free streaming thought label built on shadcn Trace primitives.
 * - Streaming before any output: "Waiting for the model" (honest about the
 *   silent gap while the provider generates, e.g. a large tool call).
 * - Streaming after output starts: "Thinking" with text shimmer (honoring
 *   prefers-reduced-motion).
 * - Finished: "Thought" or "Thought for Ns".
 * - Expandable via hover-underline + pointer cursor when reasoning text exists.
 */
export const ThoughtBlock = React.memo(function ThoughtBlock({
  block,
  className,
}: ThoughtBlockProps) {
  const isStreaming = block.state === "streaming";
  const isError =
    Boolean(block.endReason) &&
    block.endReason !== "completed" &&
    block.endReason !== "user_stopped";
  const isStopped = block.endReason === "user_stopped";

  const hasText = block.text.trim().length > 0;

  const label = block.titleOverride
    ? block.titleOverride
    : isStreaming
      ? hasText
        ? "Thinking"
        : "Waiting for the model"
      : block.durationSec && block.durationSec > 0
        ? `Thought for ${block.durationSec}s`
        : "Thought";

  const titleEl = (
    <TraceLine
      status={isStreaming ? "running" : isError ? "error" : undefined}
      className={cn(
        "text-[13px] leading-5",
        isStreaming && "text-muted-foreground",
        !isStreaming && !isError && "text-muted-foreground/85",
        isStopped && "text-muted-foreground/75",
        isError && "text-destructive",
      )}
    >
      <TraceTitle
        className={cn(
          isStreaming ? "font-medium" : "font-normal",
          hasText &&
            "underline-offset-3 group-hover/thought-trigger:underline group-focus-visible/thought-trigger:underline",
        )}
      >
        {label}
      </TraceTitle>
    </TraceLine>
  );

  if (!hasText) {
    return (
      <div
        data-slot="thought-block"
        data-state={block.state}
        className={cn("py-0.5 select-none", className)}
      >
        {titleEl}
        {block.errorMessage ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {block.errorMessage}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <Collapsible
      data-slot="thought-block"
      data-state={block.state}
      defaultOpen={false}
      className={cn("w-full min-w-0 py-0.5", className)}
    >
      <CollapsibleTrigger
        type="button"
        className="group/thought-trigger inline-flex max-w-full cursor-pointer items-center rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {titleEl}
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-open:animate-accordion-down data-closed:animate-accordion-up">
        <div className="mt-1.5 border-l border-border/70 pl-3 text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap break-words">
          {block.text}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
});
