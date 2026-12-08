"use client";

import React, { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import { Check, Loader2, RotateCcw, Wrench } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Trace } from "@/components/ui/trace";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import { Tool } from "@/components/ai-elements/tool";
import { StackTrace } from "@/components/ai-elements/stack-trace";
import { Confirmation } from "@/components/ai-elements/confirmation";
import { getStreamEndReasonMeta } from "@/lib/agent-stream-reasons";
import type { FileLineRange } from "@/lib/editor/file-deep-link";
import {
  adaptChatMessageToParts,
  extractPlainTextForCopy,
} from "@/lib/editor/message-parts-adapter";
import {
  areDisplayBlocksEqual,
  groupPartsToBlocks,
} from "@/lib/editor/group-message-parts";
import { cn } from "@/lib/utils";
import type { ChatMessage, ImageAttachment } from "@/types/chat";
import type { DisplayBlock } from "@/types/message-parts";
import { FileActivityGroup } from "./file-activity-group";
import { ResponseFooter } from "./response-footer";
import { ThoughtBlock } from "./thought-block";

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
  onBlockRender?: (
    blockId: string,
    kind: DisplayBlock["kind"],
    isLive: boolean,
  ) => void;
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

interface DisplayBlockRendererProps {
  block: DisplayBlock;
  files?: Record<string, string>;
  onOpenFile?: (path: string, range?: FileLineRange) => void;
  onBlockRender?: (
    blockId: string,
    kind: DisplayBlock["kind"],
    isLive: boolean,
  ) => void;
}

const DisplayBlockRenderer = React.memo(
  function DisplayBlockRenderer({
    block,
    files,
    onOpenFile,
    onBlockRender,
  }: DisplayBlockRendererProps) {
    onBlockRender?.(block.id, block.kind, block.isLive);

    if (block.kind === "text") {
      return (
        <MessageResponse className="w-full min-w-0 break-words [overflow-wrap:anywhere] text-sm leading-6 text-foreground/95">
          {block.text}
        </MessageResponse>
      );
    }

    if (block.kind === "thought") {
      return <ThoughtBlock block={block} />;
    }

    if (block.kind === "unknown-tool") {
      const status =
        block.state === "output-error"
          ? "error"
          : block.state === "input-streaming" || block.state === "input-available"
            ? "running"
            : undefined;
      return (
        <Trace className="py-0.5">
          <Tool
            toolName={block.toolName}
            title={
              status === "running"
                ? `Running ${block.toolName}`
                : block.path
                  ? `${block.toolName} ${block.path}`
                  : block.toolName
            }
            output={block.errorText || block.output}
            status={status}
            defaultOpen={status === "error"}
          />
        </Trace>
      );
    }

    return (
      <FileActivityGroup
        block={block}
        files={files}
        onOpenFile={onOpenFile}
      />
    );
  },
  (prev, next) =>
    areDisplayBlocksEqual(prev.block, next.block) &&
    prev.files === next.files &&
    prev.onOpenFile === next.onOpenFile,
);

function MessageBubbleImpl({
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
  onBlockRender,
}: MessageBubbleProps) {
  const [selectedImage, setSelectedImage] = useState<ImageAttachment | null>(
    null,
  );
  const [localFeedback, setLocalFeedback] = useState<"like" | "dislike" | null>(
    message.feedback ?? null,
  );

  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const isAutoHeal = isUser && message.content.startsWith(AUTO_HEAL_PREFIX);

  const parts = useMemo(() => {
    if (isUser || isSystem) return [];
    return adaptChatMessageToParts(message, { isStreaming: !!isStreaming });
  }, [isSystem, isUser, isStreaming, message]);

  const blocks = useMemo(() => {
    if (isUser || isSystem) return [];
    return groupPartsToBlocks(parts, !!isStreaming);
  }, [isStreaming, isSystem, isUser, parts]);

  const copyableText = useMemo(
    () => extractPlainTextForCopy(parts),
    [parts],
  );

  const activeFeedback =
    message.feedback !== undefined ? message.feedback : localFeedback;

  const handleFeedback = useCallback(
    (messageId: string, resolved: "like" | "dislike" | null) => {
      setLocalFeedback(resolved);
      onFeedback?.(messageId, resolved);
    },
    [onFeedback],
  );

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
              <Loader2 className="size-3 animate-spin motion-reduce:animate-none shrink-0" />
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

  if (isSystem) {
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

  if (isUser) {
    return (
      <Message
        from="user"
        className="group w-full flex-col data-[align=end]:flex-col items-end gap-1.5 animate-fade-in"
      >
        {message.images && message.images.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5 max-w-[88%] sm:max-w-[78%]">
            {message.images.map((img, index) => (
              <button
                key={index}
                type="button"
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

        <MessageContent className="items-end">
          <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-6 font-normal">
            {message.content}
          </p>
        </MessageContent>

        <span className="px-1 text-[10px] text-muted-foreground/60 whitespace-nowrap">
          {formatTime(message.timestamp)}
        </span>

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
      </Message>
    );
  }

  const streamEnd = message.streamEnd;
  const endMeta = streamEnd ? getStreamEndReasonMeta(streamEnd.reason) : null;
  const hasTurnContent = blocks.some(
    (b) =>
      b.kind === "text" ||
      b.kind === "read-group" ||
      b.kind === "write-group" ||
      b.kind === "unknown-tool" ||
      (b.kind === "thought" && !b.endReason),
  );
  const hasTextContent = blocks.some((b) => b.kind === "text");
  const isSuperseded =
    Boolean(message.traceSuperseded) || streamEnd?.reason === "superseded";

  if (isSuperseded) {
    return null;
  }

  return (
    <Message
      from="assistant"
      aria-busy={Boolean(isStreaming)}
      aria-live={isStreaming ? "polite" : "off"}
      className="group w-full max-w-full min-w-0 flex-col gap-1.5 py-1 animate-fade-in"
    >
      <MessageContent className="w-full max-w-full min-w-0 gap-2">
        {blocks.map((block) => (
          <DisplayBlockRenderer
            key={block.id}
            block={block}
            files={files}
            onOpenFile={onOpenFile}
            onBlockRender={onBlockRender}
          />
        ))}

        {streamEnd && streamEnd.reason === "tool_error" ? (
          <StackTrace trace={streamEnd.message || "Tool execution failed"} />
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
        !isStreaming &&
        endMeta?.uiPattern !== "confirmation" &&
        streamEnd.retryable &&
        onRetry ? (
          <div className="pt-1">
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

        {message.mode === "plan" &&
        !isStreaming &&
        onExecutePlan &&
        hasTextContent ? (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
            <span className="truncate font-medium text-foreground/80">
              Plan ready to build
            </span>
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
        ) : null}
      </MessageContent>

      {!isStreaming && hasTurnContent && (
        <ResponseFooter
          messageId={message.id}
          copyText={copyableText || cleanLegacyCopyFallback(message.content)}
          completedTimestamp={message.completedAt ?? message.timestamp}
          feedback={activeFeedback}
          onFeedback={handleFeedback}
        />
      )}
    </Message>
  );
}

function cleanLegacyCopyFallback(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/<(?:think|thought|reasoning)>[\s\S]*?<\/(?:think|thought|reasoning)>/gi, "")
    .replace(/<file\s+path="[^"]+">\n?[\s\S]*?\n?<\/file>/g, "")
    .trim();
}

export const MessageBubble = React.memo(
  MessageBubbleImpl,
  (prev, next) =>
    prev.message === next.message &&
    prev.isStreaming === next.isStreaming &&
    prev.isAutoHealingProgress === next.isAutoHealingProgress &&
    prev.files === next.files &&
    prev.onOpenFile === next.onOpenFile &&
    prev.onFeedback === next.onFeedback,
);
