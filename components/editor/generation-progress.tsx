"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, RotateCcw } from "@/components/icons";
import { Trace } from "@/components/ui/trace";
import { Button } from "@/components/ui/button";
import { Reasoning } from "@/components/ai-elements/reasoning";
import { Tool } from "@/components/ai-elements/tool";
import { StackTrace } from "@/components/ai-elements/stack-trace";
import { Confirmation } from "@/components/ai-elements/confirmation";
import {
  formatElapsedSeconds,
  formatToolPastTitle,
  formatToolPresentTitle,
  getStreamEndReasonMeta,
} from "@/lib/agent-stream-reasons";
import { cn } from "@/lib/utils";
import type { AgentStreamEndState, AgentTraceStep } from "@/types/chat";

export interface GenerationProgressProps {
  traceSteps?: AgentTraceStep[];
  streamEnd?: AgentStreamEndState;
  traceSuperseded?: boolean;
  isStreaming: boolean;
  files?: Record<string, string>;
  onOpenFile?: (path: string) => void;
  onRetry?: () => void;
  onUpgradePlan?: () => void;
  onSummarizeAndContinue?: () => void;
}

type FileBatchKind = "read" | "write";

interface ParsedToolStep {
  toolName: string;
  filePath: string;
  batchKind: FileBatchKind | null;
}

type TraceRenderItem =
  | { type: "thinking"; step: AgentTraceStep }
  | { type: "tool"; step: AgentTraceStep }
  | { type: "file_batch"; id: string; kind: FileBatchKind; steps: AgentTraceStep[] };

function parseToolStep(step: AgentTraceStep): ParsedToolStep {
  const raw = (step.tool ?? "").trim();
  const spaceIdx = raw.indexOf(" ");
  const toolName = spaceIdx === -1 ? raw : raw.slice(0, spaceIdx);
  const filePath = spaceIdx === -1 ? "" : raw.slice(spaceIdx + 1).trim();

  if (toolName === "readFile" && filePath) {
    return { toolName, filePath, batchKind: "read" };
  }
  if ((toolName === "writeFile" || toolName === "deleteFile") && filePath) {
    return { toolName, filePath, batchKind: "write" };
  }
  return { toolName, filePath, batchKind: null };
}

function groupTraceSteps(traceSteps: AgentTraceStep[]): TraceRenderItem[] {
  const items: TraceRenderItem[] = [];

  for (const step of traceSteps) {
    if (step.phase === "thinking") {
      items.push({ type: "thinking", step });
      continue;
    }

    const parsed = parseToolStep(step);
    if (!parsed.batchKind) {
      items.push({ type: "tool", step });
      continue;
    }

    const prev = items[items.length - 1];
    if (prev && prev.type === "file_batch" && prev.kind === parsed.batchKind) {
      prev.steps.push(step);
    } else {
      items.push({
        type: "file_batch",
        id: `batch-${parsed.batchKind}-${step.id}`,
        kind: parsed.batchKind,
        steps: [step],
      });
    }
  }

  return items;
}

function extractLineRange(
  stepText: string,
  filePath: string,
  files?: Record<string, string>,
): string {
  const match = stepText.match(/#L\d+(?:-\d+)?/);
  if (match) return match[0];

  const content = files?.[filePath];
  if (typeof content === "string") {
    const lineCount = content.length === 0 ? 1 : content.split("\n").length;
    return `#L1-${lineCount}`;
  }
  return "#L1-1";
}

function extractDiffCounts(
  step: AgentTraceStep,
): { added: number; deleted: number } | null {
  const matches = Array.from(step.text.matchAll(/\+(\d+)\s+-(\d+)/g));
  if (matches.length > 0) {
    const last = matches[matches.length - 1];
    return {
      added: parseInt(last[1], 10),
      deleted: parseInt(last[2], 10),
    };
  }
  if (step.status === "running") {
    return null;
  }
  return { added: 0, deleted: 0 };
}

function FileBatchCard({
  kind,
  steps,
  now,
  files,
  onOpenFile,
}: {
  kind: FileBatchKind;
  steps: AgentTraceStep[];
  now: number;
  files?: Record<string, string>;
  onOpenFile?: (path: string) => void;
}) {
  const [open, setOpen] = useState(true);

  const uniqueEntries = useMemo(() => {
    const map = new Map<string, AgentTraceStep>();
    for (const step of steps) {
      const { filePath } = parseToolStep(step);
      if (filePath) {
        map.set(filePath, step);
      }
    }
    return Array.from(map.entries()).map(([filePath, step]) => ({
      filePath,
      step,
    }));
  }, [steps]);

  const isRunning = steps.some((s) => s.status === "running");
  const hasError = steps.some((s) => s.status === "error");
  const firstStartedAt = steps[0]?.startedAt ?? now;
  const lastEndedAt = isRunning
    ? undefined
    : steps.reduce<number | undefined>((max, s) => {
        const end = s.endedAt ?? s.startedAt;
        return max === undefined ? end : Math.max(max, end);
      }, undefined);
  const elapsed = formatElapsedSeconds(firstStartedAt, lastEndedAt, now);

  const label = kind === "read" ? "Reading Files" : "Writing Files";

  return (
    <div
      data-slot="file-batch-card"
      data-status={isRunning ? "running" : hasError ? "error" : undefined}
      className={cn(
        "w-full rounded-lg border border-border/60 bg-muted/20 text-xs overflow-hidden",
        hasError && "border-destructive/40",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer hover:bg-muted/35 transition-colors"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {open ? (
            <ChevronDown className="size-3.5 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="size-3.5 text-muted-foreground shrink-0" />
          )}
          <span
            className={cn(
              "text-[13px] truncate",
              isRunning
                ? "font-medium text-foreground shimmer"
                : "font-medium text-foreground/90",
              hasError && "text-destructive",
            )}
          >
            {label}
          </span>
        </div>
        {elapsed ? (
          <span className="text-[11px] text-muted-foreground/70 tabular-nums shrink-0">
            {elapsed}
          </span>
        ) : null}
      </button>

      {open && uniqueEntries.length > 0 && (
        <div className="border-t border-border/40 divide-y divide-border/30">
          {uniqueEntries.map(({ filePath, step }) => {
            const lineRange =
              kind === "read"
                ? extractLineRange(step.text, filePath, files)
                : null;
            const diff = kind === "write" ? extractDiffCounts(step) : null;

            return (
              <button
                key={filePath}
                type="button"
                onClick={() => onOpenFile?.(filePath)}
                className="group/file-link flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left hover:bg-muted/40 transition-colors cursor-pointer"
                title={`Open ${filePath} in editor`}
              >
                <span className="truncate font-mono text-[12px] text-foreground/85 group-hover/file-link:text-primary group-hover/file-link:underline underline-offset-2">
                  {filePath}
                </span>

                {kind === "read" ? (
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {step.status === "running" && !step.text.includes("#L")
                      ? "…"
                      : lineRange}
                  </span>
                ) : (
                  <span className="shrink-0 font-mono text-[11px] tabular-nums flex items-center gap-1.5">
                    {diff === null ? (
                      <span className="text-muted-foreground">…</span>
                    ) : (
                      <>
                        <span className="text-emerald-500">+{diff.added}</span>
                        <span className="text-rose-500">-{diff.deleted}</span>
                      </>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function GenerationProgress({
  traceSteps = [],
  streamEnd,
  traceSuperseded,
  isStreaming,
  files,
  onOpenFile,
  onRetry,
  onUpgradePlan,
  onSummarizeAndContinue,
}: GenerationProgressProps) {
  const hasRunningStep = traceSteps.some((s) => s.status === "running");
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!hasRunningStep && !isStreaming) return;
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasRunningStep, isStreaming]);

  const groupedItems = useMemo(() => groupTraceSteps(traceSteps), [traceSteps]);

  // Spec: "'superseded' renders nothing: remove the in-progress trace outright, the new turn replaces it."
  if (traceSuperseded || streamEnd?.reason === "superseded") {
    return null;
  }

  if (traceSteps.length === 0) {
    return null;
  }

  const lastIdx = traceSteps.length - 1;
  const endMeta = streamEnd ? getStreamEndReasonMeta(streamEnd.reason) : null;
  const lastStepIsRunning = traceSteps[lastIdx]?.status === "running";

  return (
    <div className="space-y-2 py-1 text-[13px]">
      <Trace className="space-y-1.5">
        {groupedItems.map((item) => {
          if (item.type === "file_batch") {
            return (
              <FileBatchCard
                key={item.id}
                kind={item.kind}
                steps={item.steps}
                now={now}
                files={files}
                onOpenFile={onOpenFile}
              />
            );
          }

          const step = item.step;
          const isRunning = step.status === "running";
          const title =
            step.titleOverride ??
            (step.phase === "thinking"
              ? isRunning
                ? "Thinking…"
                : "Thought"
              : isRunning
                ? formatToolPresentTitle(step.tool)
                : formatToolPastTitle(step.tool));

          const elapsed = formatElapsedSeconds(step.startedAt, step.endedAt, now);

          if (item.type === "thinking") {
            return (
              <Reasoning
                key={step.id}
                title={title}
                description={elapsed}
                status={step.status}
                endReason={step.endReason}
                defaultOpen={false}
              >
                {step.text ? step.text : undefined}
              </Reasoning>
            );
          }

          return (
            <Tool
              key={step.id}
              toolName={step.tool}
              title={title}
              description={elapsed}
              output={step.text || undefined}
              status={step.status}
              endReason={step.endReason}
              defaultOpen={step.status === "error" && Boolean(step.text)}
            />
          );
        })}
      </Trace>

      {streamEnd && streamEnd.reason === "tool_error" ? (
        <StackTrace
          trace={
            streamEnd.message ||
            traceSteps[lastIdx]?.errorMessage ||
            traceSteps[lastIdx]?.text ||
            "Tool execution failed"
          }
        />
      ) : null}

      {streamEnd &&
      endMeta?.uiPattern === "confirmation" &&
      streamEnd.reason === "budget_exhausted" ? (
        <Confirmation
          title={endMeta.confirmationTitle ?? endMeta.label}
          description={streamEnd.message || endMeta.confirmationDescription}
          confirmLabel={endMeta.confirmationCtaLabel ?? "Upgrade plan"}
          onConfirm={onUpgradePlan}
        />
      ) : null}

      {streamEnd &&
      endMeta?.uiPattern === "confirmation" &&
      streamEnd.reason === "context_length_exceeded" ? (
        <Confirmation
          title={endMeta.confirmationTitle ?? endMeta.label}
          description={streamEnd.message || endMeta.confirmationDescription}
          confirmLabel={
            endMeta.confirmationCtaLabel ?? "Summarize and continue"
          }
          onConfirm={onSummarizeAndContinue}
        />
      ) : null}

      {streamEnd &&
      !lastStepIsRunning &&
      endMeta?.uiPattern !== "confirmation" &&
      streamEnd.retryable &&
      onRetry ? (
        <div className="pl-6 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="h-7 gap-1.5 px-2.5 text-xs text-foreground/85 hover:text-foreground cursor-pointer"
          >
            <RotateCcw className="size-3.5" />
            <span>{endMeta?.actionLabel ?? "Retry"}</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
