"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import {
  Check,
  Loader2,
  RotateCcw,
  Wrench,
} from "@/components/icons";
import {
  Message,
  MessageResponse,
} from "@/components/ai-elements/message";
import { FileActivityGroup } from "@/components/editor/file-activity-group";
import { ResponseFooter } from "@/components/editor/response-footer";
import { ThoughtBlock } from "@/components/editor/thought-block";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getStreamEndReasonMeta } from "@/lib/agent-stream-reasons";
import type { FileLineRange } from "@/lib/editor/file-deep-link";
import {
  areDisplayBlocksEqual,
  groupPartsToBlocks,
} from "@/lib/editor/group-message-parts";
import {
  adaptChatMessageToParts,
  extractPlainTextForCopy,
} from "@/lib/editor/message-parts-adapter";
import { cn } from "@/lib/utils";
import type { ChatMessage, ImageAttachment } from "@/types/chat";
import type { DisplayBlock } from "@/types/message-parts";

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
  onBlockRender?: (blockId: string) => void;
}

const AUTO_HEAL_PREFIX = "[AUTO-HEAL]";

function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

interface DisplayBlockRendererProps {
  block: DisplayBlock;
  files?: Record<string, string>;
  onOpenFile?: (path: string, range?: FileLineRange) => void;
  onBlockRender?: (blockId: string) => void;
}

const DisplayBlockRenderer = React.memo(
  function DisplayBlockRenderer({
    block,
    files,
    onOpenFile,
    onBlockRender,
  }: DisplayBlockRendererProps) {
    onBlockRender?.(block.id);

    if (block.kind === "thought") {
      return <ThoughtBlock block={block} />;
    }

    if (block.kind === "read-group" || block.kind === "write-group") {
      return (
        <FileActivityGroup
          block={block}
          files={files}
          onOpenFile={onOpenFile}
        />
      );
    }

    if (block.kind === "text") {
      return (
        <MessageResponse className="w-full min-w-0 break-words [overflow-wrap:anywhere] text-sm leading-6 text-foreground/95">
          {block.text}
        </MessageResponse>
      );
    }

    return (
      <div
        data-slot="unknown-tool-block"
        className="flex items-center gap-2 py-0.5 text-xs text-muted-foreground"
      >
        <span className="truncate font-medium text-foreground/80">
          {block.toolName || "Tool"}
        </span>
        {block.path ? (
          <span className="truncate text-muted-foreground/80">{block.path}</span>
        ) : null}
        {block.errorText || block.output ? (
          <span className="truncate text-muted-foreground/80">
            {block.errorText ?? block.output}
          </span>
        ) : null}
      </div>
    );
  },
  (prev, next) =>
    areDisplayBlocksEqual(prev.block, next.block) &&
    prev.files === next.files &&
    prev.onOpenFile === next.onOpenFile &&
    prev.onBlockRender === next.onBlockRender,
);

export const MessageBubble = React.memo(function MessageBubble({
  message,
  isStreaming = false,
  isAutoHealingProgress = false,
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
  const isUser = message.role === "user";
  const isAutoHeal = isUser && message.content.startsWith(AUTO_HEAL_PREFIX);

  const parts = useMemo(() => {
    if (isUser || message.role === "system") return [];
    return adaptChatMessageToParts(message, { isStreaming });
  }, [isUser, message, isStreaming]);

  const blocks = useMemo(() => {
    if (isUser || message.role === "system") return [];
    return groupPartsToBlocks(parts, isStreaming);
  }, [isUser, message.role, parts, isStreaming]);

  const copyText = useMemo(() => {
    if (isUser || message.role === "system") return "";
    return extractPlainTextForCopy(parts);
  }, [isUser, message.role, parts]);

  if (isAutoHeal) {
    const attemptMatch = message.content.match(/attempt\s+(\d)/i);
    const attempt = attemptMatch ? attemptMatch[1] : "1";
    const healDone = !isAutoHealingProgress;

    return (
      <div className="group flex w-full items-start gap-2.5 animate-fade-in">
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

  if (isUser) {
    return (
      <div className="group flex w-full flex-col items-end gap-1.5 animate-fade-in">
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

        <div className="max-w-[88%] sm:max-w-[80%] rounded-2xl rounded-tr-xs bg-secondary/80 border border-border/60 px-3.5 py-2 text-sm text-foreground shadow-xs">
          <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-6 font-normal">
            {message.content}
          </p>
        </div>

        <span className="px-1 text-[10px] text-muted-foreground/60">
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
                    width={1200}
                    height={900}
                    src={`data:${selectedImage.mediaType};base64,${selectedImage.base64}`}
                    alt={selectedImage.name || "Attached image"}
                    className="max-h-[85vh] max-w-full rounded-lg object-contain"
                  />
                </div>
                {selectedImage.name && (
                  <p className="text-xs text-white/80">{selectedImage.name}</p>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    );
  }

  const streamEnd = message.streamEnd;
  const endMeta =
    streamEnd && streamEnd.reason !== "completed"
      ? getStreamEndReasonMeta(streamEnd.reason)
      : null;

  return (
    <Message
      from="assistant"
      aria-busy={isStreaming ? "true" : undefined}
      aria-live={isStreaming ? "polite" : undefined}
      data-message-id={message.id}
      className="w-full min-w-0 max-w-full flex-col gap-2"
    >
      {blocks.length > 0 ? (
        <div className="flex w-full min-w-0 flex-col gap-2">
          {blocks.map((block) => (
            <DisplayBlockRenderer
              key={block.id}
              block={block}
              files={files}
              onOpenFile={onOpenFile}
              onBlockRender={onBlockRender}
            />
          ))}
        </div>
      ) : isStreaming ? (
        <ThoughtBlock
          block={{
            kind: "thought",
            id: `${message.id}-pending-thought`,
            text: "",
            durationSec: message.reasoningDuration,
            state: "streaming",
            isLive: true,
          }}
        />
      ) : null}

      {!isStreaming && endMeta && streamEnd && streamEnd.reason !== "user_stopped" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
          <span>
            <strong className="font-medium text-foreground">{endMeta.label}</strong>
            {streamEnd.message
              ? ` — ${streamEnd.message}`
              : endMeta.confirmationDescription
                ? ` — ${endMeta.confirmationDescription}`
                : null}
          </span>
          <div className="flex items-center gap-1.5">
            {streamEnd.reason === "budget_exhausted" && onUpgradePlan ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onUpgradePlan}
                className="h-7 px-2.5 text-xs cursor-pointer"
              >
                {endMeta.confirmationCtaLabel ?? "Upgrade"}
              </Button>
            ) : null}
            {(streamEnd.reason === "context_length_exceeded" ||
              streamEnd.reason === "max_output_tokens") &&
            onSummarizeAndContinue ? (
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
            {streamEnd.retryable && onRetry ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRetry}
                className="h-7 px-2.5 text-xs cursor-pointer"
              >
                Retry
              </Button>
            ) : null}
          </div>
        </div>
      )}

      {message.mode === "plan" &&
        !isStreaming &&
        onExecutePlan &&
        message.content.trim().length > 0 && (
          <div className="mt-1 flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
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
        )}

      {!isStreaming && (
        <ResponseFooter
          messageId={message.id}
          copyText={copyText}
          completedTimestamp={message.completedAt ?? message.timestamp}
          feedback={message.feedback ?? null}
          onFeedback={onFeedback}
        />
      )}
    </Message>
  );
});
