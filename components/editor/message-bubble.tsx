"use client";

import { cn } from "@/lib/utils";
import { ChatMessage, ImageAttachment } from "@/types/chat";
import {
  Check,
  Copy,
  Loader2,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  Wrench,
} from "@/components/icons";
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Button } from "../ui/button";
import remarkGfm from "remark-gfm";
import ReactMarkdown from "react-markdown";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { GenerationProgress } from "./generation-progress";
import { Reasoning } from "@/components/ai-elements/reasoning";
import type { FileLineRange } from "@/lib/editor/file-deep-link";
import Image from "next/image";

export interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  isAutoHealingProgress?: boolean;
  files?: Record<string, string>;
  onOpenFile?: (path: string, range?: FileLineRange) => void;
  onFeedback?: (messageId: string, feedback: "like" | "dislike" | null) => void;
  onExecutePlan?: (planContent: string) => void;
  onRetry?: () => void;
  onUpgradePlan?: () => void;
  onSummarizeAndContinue?: () => void;
}

const FILES_TAG_REGEX = /<file\s+path="[^"]+">\n?[\s\S]*?\n?<\/file>/g;

const PARTIAL_FILE_REGEX = /<file\s+path="[^"]+">[\s\S]*$/;

const COMPLETE_THINK_REGEX =
  /<(?:think|thought|reasoning)>([\s\S]*?)<\/(?:think|thought|reasoning)>/i;

const STREAMING_THINK_REGEX = /<(?:think|thought|reasoning)>([\s\S]*)$/i;

function extractReasoning(
  content: string,
  explicitReasoning?: string,
  isStreaming = false,
): { reasoningText: string; isReasoningStreaming: boolean } {
  if (explicitReasoning && explicitReasoning.trim().length > 0) {
    return {
      reasoningText: explicitReasoning.trim(),
      isReasoningStreaming:
        !!isStreaming && (!content || content.trim().length === 0),
    };
  }

  const completeMatch = content.match(COMPLETE_THINK_REGEX);
  if (completeMatch) {
    return {
      reasoningText: completeMatch[1].trim(),
      isReasoningStreaming: false,
    };
  }

  if (isStreaming) {
    const streamingMatch = content.match(STREAMING_THINK_REGEX);
    if (streamingMatch) {
      return {
        reasoningText: streamingMatch[1].trim(),
        isReasoningStreaming: true,
      };
    }
  }

  return {
    reasoningText: "",
    isReasoningStreaming: false,
  };
}

function stripThinkTag(content: string, isStreaming = false): string {
  let cleaned = content.replace(COMPLETE_THINK_REGEX, "");
  if (isStreaming) {
    cleaned = cleaned.replace(STREAMING_THINK_REGEX, "");
  }
  return cleaned;
}

function stripFileTag(content: string, isStreaming = false): string {
  let cleaned = content.replace(FILES_TAG_REGEX, "").replace(/\n{3,}/g, "\n\n");

  if (isStreaming) {
    cleaned = cleaned.replace(PARTIAL_FILE_REGEX, "");
  }

  cleaned = cleaned.replace(/<\/file>/g, "");

  return cleaned.trim();
}

const AUTO_HEAL_PREFIX = "The app has a build/runtime error";

function extractAttemptNumber(content: string): number {
  const match = content.match(/\(attempt (\d+)\/\d+\)/);
  return match ? parseInt(match[1], 10) : 1;
}

function formatTime(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatRelativeTime(timestamp: string): string {
  const ts = new Date(timestamp).getTime();
  if (Number.isNaN(ts)) return "";
  const diffMs = Math.max(0, Date.now() - ts);
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatTime(timestamp);
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none w-full min-w-0 break-words [overflow-wrap:anywhere] text-sm leading-6 text-foreground/95 [&_h1]:text-base [&_h1]:font-semibold [&_h1]:tracking-tight [&_h1]:mt-4 [&_h1]:mb-2 [&_h1:first-child]:mt-0 [&_h2]:text-[15px] [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:mt-3.5 [&_h2]:mb-1.5 [&_h2:first-child]:mt-0 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1 [&_h3:first-child]:mt-0 [&_p]:mb-2.5 [&_p:last-child]:mb-0 [&_ul]:my-2 [&_ul]:pl-5 [&_ul]:list-disc [&_ul]:text-sm [&_ol]:my-2 [&_ol]:pl-5 [&_ol]:list-decimal [&_ol]:text-sm [&_li]:my-1 [&_li]:leading-6 [&_strong]:font-semibold [&_strong]:text-foreground [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_blockquote]:my-2.5 [&_hr]:my-3 [&_hr]:border-border/60 overflow-hidden">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(uri) => {
          const trimmed = uri.trim();
          if (!trimmed) return "";
          if (trimmed.startsWith("#")) return trimmed;
          if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
          try {
            const parsed = new URL(trimmed);
            if (
              parsed.protocol === "http:" ||
              parsed.protocol === "https:" ||
              parsed.protocol === "mailto:"
            ) {
              return trimmed;
            }
          } catch {
            // Reject invalid or non-explicit schemes
          }
          return "";
        }}
        components={{
          pre: MarkdownPre,
          code: MarkdownCode,
          table({
            children,
            node,
            ...props
          }: React.ComponentPropsWithoutRef<"table"> & { node?: unknown }) {
            return (
              <div className="my-3 w-full max-w-full overflow-x-auto rounded-lg border border-border/60">
                <table className="w-full text-[13px] text-left" {...props}>
                  {children}
                </table>
              </div>
            );
          },
          th({
            children,
            node,
            ...props
          }: React.ComponentPropsWithoutRef<"th"> & { node?: unknown }) {
            return (
              <th
                className="border-b border-border/60 bg-muted/30 px-3 py-2 font-medium text-foreground whitespace-nowrap"
                {...props}
              >
                {children}
              </th>
            );
          },
          td({
            children,
            node,
            ...props
          }: React.ComponentPropsWithoutRef<"td"> & { node?: unknown }) {
            return (
              <td
                className="border-b border-border/40 px-3 py-1.5 text-muted-foreground last:border-b-0"
                {...props}
              >
                {children}
              </td>
            );
          },
          a({
            children,
            href,
            node,
            ...props
          }: React.ComponentPropsWithoutRef<"a"> & { node?: unknown }) {
            if (!href) {
              return <span className="text-muted-foreground">{children}</span>;
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noreferrer noopener"
                className="text-primary underline-offset-4 hover:underline break-all [overflow-wrap:anywhere]"
                {...props}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

const PreContext = createContext(false);

function MarkdownPre({
  children,
  node,
  ...props
}: React.ComponentPropsWithoutRef<"pre"> & { node?: unknown }) {
  const [copied, setCopied] = useState(false);

  let language = "code";
  let rawCode = "";

  if (React.isValidElement(children)) {
    const childProps = children.props as {
      className?: string;
      children?: React.ReactNode;
    };
    const match = /language-(\w+)/.exec(childProps.className || "");
    if (match) language = match[1];
    rawCode =
      typeof childProps.children === "string"
        ? childProps.children.replace(/\n$/, "")
        : String(childProps.children ?? "").replace(/\n$/, "");
  }

  const handleCopy = useCallback(() => {
    if (!rawCode) return;
    navigator.clipboard
      .writeText(rawCode)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => { });
  }, [rawCode]);

  return (
    <div className="relative my-3 w-full max-w-full rounded-lg border border-border/60 bg-muted/25 overflow-hidden font-mono text-xs not-prose">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/50 bg-muted/30 text-[11px] text-muted-foreground select-none">
        <span className="font-medium text-foreground/75 truncate uppercase tracking-wider">
          {language}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="hover:text-foreground text-[11px] font-medium cursor-pointer transition-colors"
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        className="p-3 overflow-x-auto text-xs leading-relaxed max-w-full w-full"
        {...props}
      >
        <PreContext.Provider value={true}>{children}</PreContext.Provider>
      </pre>
    </div>
  );
}

function MarkdownCode({
  className,
  children,
  node,
  ...props
}: React.ComponentPropsWithoutRef<"code"> & { node?: unknown }) {
  const isInsidePre = useContext(PreContext);

  if (isInsidePre) {
    return (
      <code
        className={cn("block w-fit min-w-full font-mono", className)}
        {...props}
      >
        {children}
      </code>
    );
  }

  return (
    <code
      className="rounded bg-muted/60 border border-border/40 px-1.5 py-0.5 font-mono text-[13px] text-foreground break-all [overflow-wrap:anywhere]"
      {...props}
    >
      {children}
    </code>
  );
}

export function MessageBubble({
  message,
  isStreaming,
  isAutoHealingProgress,
  files,
  onOpenFile,
  onFeedback,
  onExecutePlan,
  onRetry,
  onUpgradePlan,
  onSummarizeAndContinue,
}: MessageBubbleProps) {
  /** Tracks which image is open in the lightbox (null = closed) */
  const [selectedImage, setSelectedImage] = useState<ImageAttachment | null>(
    null,
  );
  const [copiedResponse, setCopiedResponse] = useState(false);
  const [localFeedback, setLocalFeedback] = useState<"like" | "dislike" | null>(
    message.feedback ?? null,
  );

  const isUser = message.role === "user";

  const { reasoningText } = useMemo(() => {
    if (isUser) return { reasoningText: "", isReasoningStreaming: false };
    return extractReasoning(message.content, message.reasoning, !!isStreaming);
  }, [isUser, message.content, message.reasoning, isStreaming]);

  const hasReasoning = reasoningText.length > 0;

  /**
   * Clean the AI content for display:
   * - Remove complete or streaming <think>...</think> blocks
   * - Remove complete <file>...</file> blocks
   * - During streaming, also remove partial/incomplete blocks
   */
  const displayContent = useMemo(() => {
    if (isUser) return message.content;
    const withoutThink = stripThinkTag(message.content, !!isStreaming);
    return stripFileTag(withoutThink, !!isStreaming);
  }, [isUser, message.content, isStreaming]);

  const normalizedTraceSteps = useMemo(() => {
    if (!Array.isArray(message.traceSteps) || message.traceSteps.length === 0) {
      return undefined;
    }
    if (isStreaming) return message.traceSteps;
    return message.traceSteps.map((step) =>
      step.status === "running"
        ? {
          ...step,
          status: undefined,
          endedAt: step.endedAt ?? step.startedAt,
        }
        : step,
    );
  }, [isStreaming, message.traceSteps]);

  const hasTraceSteps =
    !isUser && Array.isArray(normalizedTraceSteps) && normalizedTraceSteps.length > 0;

  const hasToolSteps = useMemo(
    () =>
      !isUser &&
      Array.isArray(normalizedTraceSteps) &&
      normalizedTraceSteps.some((s) => s.phase === "tool_use"),
    [isUser, normalizedTraceSteps],
  );

  const { preToolExplanation, postToolSummary } = useMemo(() => {
    if (!displayContent) {
      return { preToolExplanation: "", postToolSummary: "" };
    }
    if (!hasToolSteps) {
      return { preToolExplanation: "", postToolSummary: displayContent };
    }
    const summaryMatch = displayContent.match(/(?:^|\n)(##\s+Summary\b[\s\S]*)$/);
    if (summaryMatch && summaryMatch.index !== undefined) {
      const splitIdx =
        displayContent[summaryMatch.index] === "\n"
          ? summaryMatch.index + 1
          : summaryMatch.index;
      return {
        preToolExplanation: displayContent.slice(0, splitIdx).trim(),
        postToolSummary: displayContent.slice(splitIdx).trim(),
      };
    }
    return { preToolExplanation: displayContent, postToolSummary: "" };
  }, [displayContent, hasToolSteps]);

  const activeFeedback = message.feedback !== undefined ? message.feedback : localFeedback;

  const handleCopyResponse = useCallback(() => {
    const textToCopy = displayContent || message.content;
    if (!textToCopy) return;
    navigator.clipboard
      .writeText(textToCopy)
      .then(() => {
        setCopiedResponse(true);
        setTimeout(() => setCopiedResponse(false), 2000);
      })
      .catch(() => { });
  }, [displayContent, message.content]);

  const handleFeedback = useCallback(
    (next: "like" | "dislike") => {
      const resolved = activeFeedback === next ? null : next;
      setLocalFeedback(resolved);
      onFeedback?.(message.id, resolved);
    },
    [activeFeedback, message.id, onFeedback],
  );

  /**
   * Show trace fragments during streaming (for all modes) or whenever
   * normalized trace steps / streamEnd exist on the message.
   */
  const showProgress =
    !isUser &&
    !message.traceSuperseded &&
    (hasTraceSteps || Boolean(message.streamEnd) || !!isStreaming);

  /** Whether this is an auto-heal message generated by the error listener */
  const isAutoHeal = isUser && message.content.startsWith(AUTO_HEAL_PREFIX);

  // Render auto-heal message as system-style cards instead of user bubbles
  if (isAutoHeal) {
    const attempt = extractAttemptNumber(message.content);
    const healDone = !isAutoHealingProgress;
    return (
      <div className="group flex gap-2.5 animate-fade-in">
        <div
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-md border",
            healDone
              ? "border-emerald-500/30 bg-emerald-500/10"
              : "border-amber-500/30 bg-amber-500/10",
          )}
        >
          {healDone ? (
            <Check className="size-3 text-emerald-500" />
          ) : (
            <Wrench className="size-3 text-amber-500" />
          )}
        </div>

        <div className="flex max-w-[85%] flex-col gap-1">
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium",
              healDone
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-500"
                : "border-amber-500/20 bg-amber-500/10 text-amber-500",
            )}
          >
            {healDone ? (
              <Check className="size-3 shrink-0" />
            ) : (
              <Loader2 className="size-3 animate-spin shrink-0" />
            )}
            <span>
              {healDone
                ? `Auto-fix applied (attempt ${attempt}/3)`
                : `Auto-fixing error (attempt ${attempt}/3)`}
            </span>
          </div>

          <span className="px-1 text-[10px] text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100">
            {formatTime(message.timestamp)}
          </span>
        </div>
      </div>
    );
  }

  // Render system message (e.g. "Restored to version X") as centered pills
  if (message.role === "system") {
    return (
      <div className="group flex w-full flex-col items-center gap-1 animate-fade-in py-1">
        <div className="flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3.5 py-1 text-xs text-blue-500">
          <RotateCcw className="size-3 shrink-0" />
          <span className="font-medium">{message.content}</span>
        </div>
        <span className="text-[10px] text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100">
          {formatTime(message.timestamp)}
        </span>
      </div>
    );
  }

  // Render User Message
  if (isUser) {
    return (
      <div className="group flex w-full flex-col items-end gap-1.5 animate-fade-in">
        {/* Attached image thumbnails */}
        {message.images && message.images.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5 max-w-[88%] sm:max-w-[78%]">
            {message.images.map((img, index) => (
              <button
                key={index}
                onClick={() => setSelectedImage(img)}
                className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-background cursor-pointer transition-opacity hover:opacity-80"
              >
                <Image
                  width={100}
                  height={100}
                  loading="eager"
                  src={`data:${img.mediaType};base64,${img.base64}`}
                  alt={img.name || "Attached image"}
                  className="size-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        {/* User Prompt Bubble */}
        <div className="max-w-[88%] sm:max-w-[80%] rounded-2xl rounded-tr-xs bg-secondary/80 border border-border/60 px-3.5 py-2 text-sm text-foreground shadow-xs">
          <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-6 font-normal">
            {displayContent}
          </p>
        </div>

        <span className="px-1 text-[10px] text-muted-foreground/60">
          {formatTime(message.timestamp)}
        </span>

        {/* Image lightbox */}
        {selectedImage && (
          <Dialog
            open={!!selectedImage}
            onOpenChange={(open) => !open && setSelectedImage(null)}
          >
            <DialogContent
              className="max-w-[90vw] max-h-[90vh] p-0 border-none bg-transparent shadow-none sm:max-w-[90vw] sm:max-h-[90vh] overflow-hidden"
              showCloseButton
            >
              <DialogTitle className="sr-only">
                {selectedImage.name || "Attached image"}
              </DialogTitle>
              <div className="flex flex-col items-center gap-2">
                <div className="relative max-h-[85vh] max-w-full">
                  <Image
                    src={`data:${selectedImage.mediaType};base64,${selectedImage.base64}`}
                    alt={selectedImage.name || "Full size image"}
                    width={1200}
                    height={800}
                    className="max-h-[85vh] max-w-full rounded-lg object-contain"
                    unoptimized
                  />
                </div>
                {selectedImage.name && (
                  <span className="text-xs text-muted-foreground">
                    {selectedImage.name}
                  </span>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    );
  }

  // Render Assistant Message (no card background, no header/icons, compact typography;
  // pre-tool explanation renders before Reading/Writing Files)
  return (
    <div className="group flex w-full max-w-full min-w-0 flex-col gap-1.5 py-1 animate-fade-in overflow-hidden">
      {/* Explanation emitted before reading/writing files */}
      {preToolExplanation && <MarkdownContent content={preToolExplanation} />}

      {/* Normalized Agent Trace (Thinking, Reading/Writing Files, Errors, Stopped, Confirmations, Retry) */}
      {showProgress ? (
        hasTraceSteps || message.streamEnd ? (
          <div className="w-full max-w-full min-w-0">
            <GenerationProgress
              traceSteps={normalizedTraceSteps}
              streamEnd={message.streamEnd}
              traceSuperseded={message.traceSuperseded}
              isStreaming={!!isStreaming}
              files={files}
              onOpenFile={onOpenFile}
              onRetry={onRetry}
              onUpgradePlan={onUpgradePlan}
              onSummarizeAndContinue={onSummarizeAndContinue}
            />
          </div>
        ) : (
          isStreaming && (
            <Reasoning status="running" title="Thinking…" className="my-0.5" />
          )
        )
      ) : hasReasoning ? (
        <Reasoning
          title="Thought"
          description={
            message.reasoningDuration ? `${message.reasoningDuration}s` : undefined
          }
          className="my-0.5"
        >
          {reasoningText}
        </Reasoning>
      ) : null}

      {/* Post-tool Summary / Standard Markdown Content */}
      {postToolSummary && <MarkdownContent content={postToolSummary} />}

      {/* Plan Execution Action */}
      {message.mode === "plan" && !isStreaming && onExecutePlan && displayContent && (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
          <span className="truncate font-medium text-foreground/80">Plan ready to build</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onExecutePlan(message.content)}
            className="h-7 px-3 text-xs font-medium shrink-0 cursor-pointer"
          >
            Build This Plan
          </Button>
        </div>
      )}

      {/* End-of-response Actions: Copy, Like, Dislike, Relative Time */}
      {!isStreaming && (
        <div className="mt-1 flex items-center gap-1.5 text-muted-foreground/70">
          <button
            type="button"
            onClick={handleCopyResponse}
            className="inline-flex size-6 items-center justify-center rounded-md hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
            aria-label={copiedResponse ? "Copied response" : "Copy response"}
            title={copiedResponse ? "Copied" : "Copy"}
          >
            {copiedResponse ? (
              <Check className="size-3.5 text-emerald-500" />
            ) : (
              <Copy className="size-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => handleFeedback("like")}
            className={cn(
              "inline-flex size-6 items-center justify-center rounded-md hover:bg-muted/60 transition-colors cursor-pointer",
              activeFeedback === "like"
                ? "text-emerald-500 bg-emerald-500/10"
                : "hover:text-foreground",
            )}
            aria-label="Like response"
            aria-pressed={activeFeedback === "like"}
            title="Helpful"
          >
            <ThumbsUp className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleFeedback("dislike")}
            className={cn(
              "inline-flex size-6 items-center justify-center rounded-md hover:bg-muted/60 transition-colors cursor-pointer",
              activeFeedback === "dislike"
                ? "text-rose-500 bg-rose-500/10"
                : "hover:text-foreground",
            )}
            aria-label="Dislike response"
            aria-pressed={activeFeedback === "dislike"}
            title="Not helpful"
          >
            <ThumbsDown className="size-3.5" />
          </button>
          <span className="ml-1 text-[11px] text-muted-foreground/60 tabular-nums select-none">
            {formatRelativeTime(message.timestamp)}
          </span>
        </div>
      )}
    </div>
  );
}
