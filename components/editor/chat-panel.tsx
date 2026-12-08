import { getModelById } from "@/lib/models";
import { isNewMessageUiEnabled } from "@/lib/feature-flags";
import type { FileLineRange } from "@/lib/editor/file-deep-link";
import { ChatMessage, ChatMode, ImageAttachment } from "@/types/chat";
import React, { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { ScrollArea } from "../ui/scroll-area";
import { Button } from "../ui/button";
import { TooltipProvider } from "../ui/tooltip";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "../ui/message-scroller";
import { MessageBubble } from "./message-bubble";
import { MessageBubbleV2 } from "./message-bubble-v2";
import { ChatInput } from "./chat-input";
import Image from "next/image";
import { useTheme } from "../them-provider";
import { UpgradeCTA } from "./upgrade-cta";
import { BudgetExhaustedBanner } from "./budget-exhausted-banner";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  selectChatMessages,
  selectIsStreaming,
  updateChatMessage,
} from "@/lib/store/slices/chatSlice";
import {
  selectSelectedModelId,
  selectChatMode,
  selectIsRateLimited,
  setSelectedModelId,
  setChatMode,
} from "@/lib/store/slices/editorSlice";
import {
  selectIsBudgetExhausted,
  selectBudgetPlan,
} from "@/lib/store/slices/budgetSlice";

/** Prefix used by the auto-heal system to mark machine-generated error messages */
const AUTO_HEAL_PREFIX = "The app has a build/runtime error";

export interface ChatPanelProps {
  messages?: ChatMessage[];
  isStreaming?: boolean;
  onSendMessage: (message: string, images?: ImageAttachment[]) => void;
  onStop?: () => void;
  onRetryMessage?: (messageId: string) => void;
  onUpgradePlan?: () => void;
  onSummarizeAndContinue?: (messageId: string) => void;
  selectedModelId?: string;
  onModelChange?: (modelId: string) => void;
  userPlan?: "free" | "pro" | "enterprise";
  isBudgetExhausted?: boolean;
  isRateLimited?: boolean;
  mode?: ChatMode;
  onModeChange?: (mode: ChatMode) => void;
  onExecutePlan?: (planContent: string) => void;
  pausedTask?: { taskId: string | null; message: string; totalCostSoFar?: number } | null;
  onResumeTask?: (taskId: string) => void;
  files?: Record<string, string>;
  onOpenFile?: (path: string, range?: FileLineRange) => void;
  onSubmitFeedback?: (
    messageId: string,
    feedback: "like" | "dislike" | null,
    meta?: { model?: string; hadTools?: boolean },
  ) => Promise<void> | void;
}

export function ChatPanel({
  messages: propMessages,
  isStreaming: propIsStreaming,
  onModelChange: propOnModelChange,
  onSendMessage,
  onStop,
  onRetryMessage,
  onUpgradePlan,
  onSummarizeAndContinue,
  selectedModelId: propSelectedModelId,
  userPlan: propUserPlan,
  isBudgetExhausted: propIsBudgetExhausted,
  isRateLimited: propIsRateLimited,
  mode: propMode,
  onModeChange: propOnModeChange,
  onExecutePlan,
  pausedTask,
  onResumeTask,
  files,
  onOpenFile,
  onSubmitFeedback,
}: ChatPanelProps) {
  const dispatch = useAppDispatch();
  const reduxMessages = useAppSelector(selectChatMessages);
  const reduxIsStreaming = useAppSelector(selectIsStreaming);
  const reduxSelectedModelId = useAppSelector(selectSelectedModelId);
  const reduxChatMode = useAppSelector(selectChatMode);
  const reduxIsRateLimited = useAppSelector(selectIsRateLimited);
  const reduxIsBudgetExhausted = useAppSelector(selectIsBudgetExhausted);
  const reduxUserPlan = useAppSelector(selectBudgetPlan);

  const messages = propMessages ?? reduxMessages;
  const isStreaming = propIsStreaming ?? reduxIsStreaming;
  const selectedModelId = propSelectedModelId ?? reduxSelectedModelId;
  const mode = propMode ?? reduxChatMode;
  const isRateLimited = propIsRateLimited ?? reduxIsRateLimited;
  const isBudgetExhausted = propIsBudgetExhausted ?? reduxIsBudgetExhausted;
  const userPlan = propUserPlan ?? reduxUserPlan;

  const handleModelChange = useCallback(
    (m: string) => {
      dispatch(setSelectedModelId(m));
      if (propOnModelChange) {
        propOnModelChange(m);
      }
    },
    [dispatch, propOnModelChange],
  );

  const handleModeChange = useCallback(
    (m: ChatMode) => {
      dispatch(setChatMode(m));
      if (propOnModeChange) {
        propOnModeChange(m);
      }
    },
    [dispatch, propOnModeChange],
  );

  const newUiEnabled = isNewMessageUiEnabled();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();

  const checkSystemTheme = useCallback(() => {
    if (theme === "system" && typeof window !== "undefined") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  }, [theme]);

  const selectedModel = getModelById(selectedModelId);
  const supportsVision = selectedModel?.supportsVision ?? false;

  useEffect(() => {
    if (newUiEnabled) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: isStreaming ? "auto" : "smooth",
      block: "end",
    });
  }, [messages, isStreaming, newUiEnabled]);

  const handleOptimisticFeedback = useCallback(
    (msg: ChatMessage, feedback: "like" | "dislike" | null) => {
      const prevFeedback = msg.feedback ?? null;
      dispatch(updateChatMessage({ id: msg.id, patch: { feedback } }));
      if (!onSubmitFeedback) return;

      const hadTools = Boolean(
        (msg.traceSteps && msg.traceSteps.some((s) => s.phase === "tool_use")) ||
        (msg.parts && msg.parts.some((p) => p.type === "tool")) ||
        (msg.changedFiles && msg.changedFiles.length > 0),
      );

      Promise.resolve(
        onSubmitFeedback(msg.id, feedback, {
          model: msg.model,
          hadTools,
        }),
      ).catch(() => {
        dispatch(
          updateChatMessage({
            id: msg.id,
            patch: { feedback: prevFeedback },
          }),
        );
        toast.error("Failed to save feedback");
      });
    },
    [dispatch, onSubmitFeedback],
  );

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const handleFeedbackById = useCallback(
    (messageId: string, feedback: "like" | "dislike" | null) => {
      const msg = messagesRef.current.find((m: ChatMessage) => m.id === messageId);
      if (!msg) return;
      handleOptimisticFeedback(msg, feedback);
    },
    [handleOptimisticFeedback],
  );

  const emptyStateNode = messages.length === 0 && (
    <div className="@container flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
      {/* Glowing icon */}
      <div className="relative mb-4">
        <div className="absolute inset-0 animate-pulse rounded-full bg-primary/20 blur-xl" />
        <div className="relative flex size-12 items-center select-none justify-center rounded-xl bg-primary/10 border border-primary/20">
          <Image
            width={32}
            height={32}
            loading="eager"
            src={
              theme === "dark" || checkSystemTheme() === true
                ? "/logo-no-bg.svg"
                : "/logo-no-bg-black.svg"
            }
            alt="StoneWeave"
            className="size-7"
          />
        </div>
      </div>

      <h3 className="text-base font-semibold text-foreground tracking-tight">
        What would you like to build?
      </h3>
      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
        Describe your application idea, components, or layout and AI will generate working code with a live preview.
      </p>

      {/* Suggestion prompt cards */}
      <div className="mt-5 grid grid-cols-1 @[340px]:grid-cols-2 gap-2 w-full max-w-sm">
        {[
          {
            title: "SaaS Landing Page",
            prompt: "Build a modern SaaS landing page with hero, features, and pricing table",
          },
          {
            title: "Analytics Dashboard",
            prompt: "Build a responsive analytics dashboard with metric cards and charts",
          },
          {
            title: "Kanban Task Board",
            prompt: "Build a Kanban task management board with Todo, In Progress, Done columns",
          },
          {
            title: "AI Chat Interface",
            prompt: "Build a clean AI chat interface with message bubbles and model selector",
          },
        ].map((item) => (
          <button
            key={item.title}
            onClick={() => onSendMessage(item.prompt)}
            className="flex flex-col items-start gap-1 rounded-xl border border-border/60 bg-card/60 p-2.5 text-left text-xs transition-all hover:bg-secondary hover:border-primary/30 cursor-pointer shadow-2xs"
          >
            <span className="font-semibold text-foreground text-[12px]">
              {item.title}
            </span>
            <span className="text-[11px] text-muted-foreground line-clamp-1">
              {item.prompt}
            </span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex h-full w-full min-h-0 min-w-0 flex-col overflow-hidden bg-background">
      {newUiEnabled ? (
        <TooltipProvider delayDuration={200}>
          <MessageScrollerProvider
            autoScroll={Boolean(isStreaming)}
            defaultScrollPosition="end"
          >
            <MessageScroller className="flex-1 min-h-0 min-w-0 w-full">
              <MessageScrollerViewport>
                <MessageScrollerContent className="p-4 gap-4 min-w-0 max-w-full">
                  {emptyStateNode}
                  {messages.map((message: ChatMessage, index: number) => (
                    <MessageScrollerItem
                      key={message.id}
                      messageId={message.id}
                      scrollAnchor={
                        message.role === "user" && index >= messages.length - 2
                      }
                    >
                      <MessageBubbleV2
                        message={message}
                        files={files}
                        onOpenFile={onOpenFile}
                        onFeedback={handleFeedbackById}
                        onExecutePlan={onExecutePlan}
                        onRetry={
                          onRetryMessage
                            ? () => onRetryMessage(message.id)
                            : undefined
                        }
                        onUpgradePlan={onUpgradePlan}
                        onSummarizeAndContinue={
                          onSummarizeAndContinue
                            ? () => onSummarizeAndContinue(message.id)
                            : undefined
                        }
                        isStreaming={
                          isStreaming &&
                          message.role === "assistant" &&
                          index === messages.length - 1
                        }
                        isAutoHealingProgress={
                          isStreaming &&
                          message.role === "user" &&
                          message.content.startsWith(AUTO_HEAL_PREFIX) &&
                          index === messages.length - 2
                        }
                      />
                    </MessageScrollerItem>
                  ))}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton direction="end" />
            </MessageScroller>
          </MessageScrollerProvider>
        </TooltipProvider>
      ) : (
        <ScrollArea className="flex-1 min-h-0 min-w-0 w-full overflow-hidden">
          <div className="flex flex-col space-y-4 p-4 min-w-0 max-w-full">
            {emptyStateNode}

            {messages.map((message: ChatMessage, index: number) => (
              <MessageBubble
                key={message.id}
                message={message}
                files={files}
                onOpenFile={onOpenFile}
                onFeedback={(messageId, feedback) => {
                  dispatch(updateChatMessage({ id: messageId, patch: { feedback } }));
                }}
                onExecutePlan={onExecutePlan}
                onRetry={onRetryMessage ? () => onRetryMessage(message.id) : undefined}
                onUpgradePlan={onUpgradePlan}
                onSummarizeAndContinue={
                  onSummarizeAndContinue
                    ? () => onSummarizeAndContinue(message.id)
                    : undefined
                }
                isStreaming={
                  isStreaming &&
                  message.role === "assistant" &&
                  index === messages.length - 1
                }
                isAutoHealingProgress={
                  // A user heal-prompt is "in progress" while the assistant reply
                  // immediately after it (index + 1) is the last message being streamed.
                  isStreaming &&
                  message.role === "user" &&
                  message.content.startsWith(AUTO_HEAL_PREFIX) &&
                  index === messages.length - 2
                }
              />
            ))}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
      )}

      {isBudgetExhausted && (
        <BudgetExhaustedBanner className="my-1.5" />
      )}

      {/* Pause/Resume banner when task hits cost ceiling */}
      {pausedTask && (
        <div className="mx-3 mb-2 flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-400 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold">Task paused:</span>
            <span className="text-foreground/80 truncate">
              {pausedTask.message}
              {pausedTask.totalCostSoFar !== undefined && (
                <span className="ml-1 text-muted-foreground">
                  (${pausedTask.totalCostSoFar.toFixed(4)} spent)
                </span>
              )}
            </span>
          </div>
          <Button
            size="sm"
            onClick={() => {
              if (pausedTask.taskId && onResumeTask) {
                onResumeTask(pausedTask.taskId);
              }
            }}
            className="h-7 gap-1.5 px-2.5 text-xs font-medium cursor-pointer shrink-0"
          >
            Continue
          </Button>
        </div>
      )}
      <div className="shrink-0 w-full">
        <ChatInput
          onSend={onSendMessage}
          onStop={onStop}
          isStreaming={isStreaming}
          supportsVision={supportsVision}
          isRateLimited={isRateLimited ?? false}
          selectedModelId={selectedModelId}
          onModelChange={handleModelChange}
          userPlan={userPlan}
          mode={mode}
          onModeChange={handleModeChange}
        />
      </div>
    </div>
  );
}
