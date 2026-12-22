"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Bot,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Database,
  FileX,
  Info,
  Layers,
  Link,
  RefreshCw,
  Server,
  Shield,
  Wrench,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  getStreamEndReasonMeta,
  type StreamEndIcon,
  type StreamEndTone,
} from "@/lib/agent-stream-reasons";
import { cn } from "@/lib/utils";
import type { StreamEndReason } from "@/types/agent-events";

/** Icon key -> component. Keys come from StreamEndIcon in lib/agent-stream-reasons. */
const ICON_BY_KEY: Record<StreamEndIcon, typeof AlertCircle> = {
  info: Info,
  billing: Coins,
  busy: RefreshCw,
  context: Database,
  cut: FileX,
  tool: Wrench,
  steps: Layers,
  safety: Shield,
  provider: Bot,
  server: Server,
  timeout: Clock,
  network: Link,
  alert: AlertCircle,
};

const TONE_STYLES: Record<
  StreamEndTone,
  { container: string; iconWrap: string }
> = {
  neutral: {
    container: "border-border/60 bg-muted/25",
    iconWrap: "border-border/60 bg-muted/40 text-muted-foreground",
  },
  warning: {
    container: "border-amber-500/30 bg-amber-500/10",
    iconWrap: "border-amber-500/30 bg-amber-500/10 text-amber-500",
  },
  danger: {
    container: "border-destructive/30 bg-destructive/10",
    iconWrap: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  billing: {
    container: "border-violet-500/30 bg-violet-500/10",
    iconWrap: "border-violet-500/30 bg-violet-500/10 text-violet-500",
  },
  blocked: {
    container: "border-orange-500/30 bg-orange-500/10",
    iconWrap: "border-orange-500/30 bg-orange-500/10 text-orange-500",
  },
};

export interface StreamEndCardProps {
  reason: StreamEndReason;
  /** Raw error text from the server, shown as an expandable detail when it adds information. */
  message?: string;
  retryable: boolean;
  onRetry?: () => void;
  onUpgradePlan?: () => void;
  onSummarizeAndContinue?: () => void;
}

/**
 * Dedicated end-of-turn screen. One visual per error family (tone + icon), a
 * plain-language explanation, the next step, and only the actions that can
 * actually help for that reason.
 */
export const StreamEndCard = React.memo(function StreamEndCard({
  reason,
  message,
  retryable,
  onRetry,
  onUpgradePlan,
  onSummarizeAndContinue,
}: StreamEndCardProps) {
  const meta = getStreamEndReasonMeta(reason);
  const tone = TONE_STYLES[meta.tone];
  const Icon = ICON_BY_KEY[meta.icon];
  const [showDetail, setShowDetail] = useState(false);

  const rawMessage = message?.trim() ?? "";
  // Only surface the raw text when it says something the description does not.
  const detail = rawMessage && rawMessage !== meta.description ? rawMessage : "";
  const body = meta.description || detail;

  const showUpgrade = reason === "budget_exhausted" && Boolean(onUpgradePlan);
  const showSummarize =
    (reason === "context_length_exceeded" || reason === "max_output_tokens") &&
    Boolean(onSummarizeAndContinue);
  const showRetry = retryable && Boolean(onRetry);

  return (
    <div
      data-slot="stream-end-card"
      data-reason={reason}
      data-tone={meta.tone}
      role="status"
      className={cn(
        "flex w-full min-w-0 flex-col gap-2.5 rounded-xl border px-3 py-2.5 text-xs",
        tone.container,
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border",
            tone.iconWrap,
          )}
        >
          <Icon className="size-3.5" />
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {meta.label ? (
            <p className="text-[13px] font-medium leading-5 text-foreground">
              {meta.label}
            </p>
          ) : null}
          {body ? (
            <p className="leading-relaxed text-muted-foreground break-words">
              {body}
            </p>
          ) : null}
          {meta.hint ? (
            <p className="leading-relaxed text-muted-foreground/80 break-words">
              {meta.hint}
            </p>
          ) : null}
        </div>
      </div>

      {(showUpgrade || showSummarize || showRetry || detail) && (
        <div className="flex flex-wrap items-center justify-end gap-1.5 pl-8">
          {detail ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-expanded={showDetail}
              onClick={() => setShowDetail((prev) => !prev)}
              className="h-7 gap-1 px-2 text-xs text-muted-foreground cursor-pointer"
            >
              {showDetail ? "Hide details" : "Show details"}
              {showDetail ? (
                <ChevronUp className="size-3" />
              ) : (
                <ChevronDown className="size-3" />
              )}
            </Button>
          ) : null}

          {showUpgrade ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onUpgradePlan}
              className="h-7 px-2.5 text-xs cursor-pointer"
            >
              {meta.confirmationCtaLabel ?? "Upgrade"}
            </Button>
          ) : null}

          {showSummarize ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onSummarizeAndContinue}
              className="h-7 px-2.5 text-xs cursor-pointer"
            >
              Summarize &amp; continue
            </Button>
          ) : null}

          {showRetry ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRetry}
              className="h-7 px-2.5 text-xs cursor-pointer"
            >
              {reason === "user_stopped" ? (meta.actionLabel ?? "Resume") : "Retry"}
            </Button>
          ) : null}
        </div>
      )}

      {showDetail && detail ? (
        <div className="ml-8 rounded-lg border border-border/50 bg-background/60 px-2.5 py-2 font-mono text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap break-words">
          {detail}
        </div>
      ) : null}
    </div>
  );
});
