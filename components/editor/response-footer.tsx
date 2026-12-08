"use client";

import React, { useCallback, useState } from "react";
import { Check, Copy, ThumbsDown, ThumbsUp } from "@/components/icons";
import {
  MessageAction,
  MessageActions,
  MessageToolbar,
} from "@/components/ai-elements/message";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  formatShortRelativeTime,
  useRelativeTimeTick,
} from "@/hooks/use-relative-time-tick";
import { cn } from "@/lib/utils";

export interface ResponseFooterProps {
  messageId: string;
  copyText: string;
  completedTimestamp: string;
  feedback?: "like" | "dislike" | null;
  onFeedback?: (messageId: string, feedback: "like" | "dislike" | null) => void;
  className?: string;
}

/**
 * Assistant response footer built on AI Elements MessageToolbar & MessageActions.
 * Order: Copy, Like, Dislike, relative time (with exact timestamp tooltip).
 */
export const ResponseFooter = React.memo(function ResponseFooter({
  messageId,
  copyText,
  completedTimestamp,
  feedback = null,
  onFeedback,
  className,
}: ResponseFooterProps) {
  const [copied, setCopied] = useState(false);

  // Subscribes to the single shared 30s ticker across all footers
  useRelativeTimeTick();

  const handleCopy = useCallback(() => {
    if (!copyText) return;
    navigator.clipboard
      .writeText(copyText)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  }, [copyText]);

  const handleToggleFeedback = useCallback(
    (next: "like" | "dislike") => {
      const resolved = feedback === next ? null : next;
      onFeedback?.(messageId, resolved);
    },
    [feedback, messageId, onFeedback],
  );

  const relativeLabel = formatShortRelativeTime(completedTimestamp);
  const exactTimestamp = (() => {
    const d = new Date(completedTimestamp);
    return Number.isNaN(d.getTime()) ? completedTimestamp : d.toLocaleString();
  })();

  return (
    <MessageToolbar className={cn("mt-1 w-full min-w-0 flex-wrap px-0", className)}>
      <MessageActions className="shrink-0 px-0 gap-1">
        <MessageAction
          label={copied ? "Copied response" : "Copy response"}
          onClick={handleCopy}
          disabled={!copyText}
          className="size-6 p-0"
        >
          {copied ? (
            <Check className="size-3.5 text-diff-added" />
          ) : (
            <Copy className="size-3.5" />
          )}
        </MessageAction>

        <MessageAction
          label="Like response"
          aria-pressed={feedback === "like"}
          onClick={() => handleToggleFeedback("like")}
          className={cn(
            "size-6 p-0",
            feedback === "like" && "text-diff-added bg-emerald-500/10",
          )}
        >
          <ThumbsUp className="size-3.5" />
        </MessageAction>

        <MessageAction
          label="Dislike response"
          aria-pressed={feedback === "dislike"}
          onClick={() => handleToggleFeedback("dislike")}
          className={cn(
            "size-6 p-0",
            feedback === "dislike" && "text-diff-removed bg-rose-500/10",
          )}
        >
          <ThumbsDown className="size-3.5" />
        </MessageAction>
      </MessageActions>

      {relativeLabel ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <time
              dateTime={completedTimestamp}
              suppressHydrationWarning
              tabIndex={0}
              className="ml-1 shrink-0 whitespace-nowrap text-[11px] text-muted-foreground/70 tabular-nums select-none rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {relativeLabel}
            </time>
          </TooltipTrigger>
          <TooltipContent>
            <p>{exactTimestamp}</p>
          </TooltipContent>
        </Tooltip>
      ) : null}
    </MessageToolbar>
  );
});
