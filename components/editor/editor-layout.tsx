"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { EditorHeader } from "./editor-header";
import type { FileLineRange } from "@/lib/editor/file-deep-link";
import { cn } from "@/lib/utils";
import { LimestoneEffort } from "@/lib/models";
import { ChatPanel } from "./chat-panel";
import { ImageAttachment } from "@/types/chat";
import type { AskUserQuestionSet } from "@/types/ask-user";
import type { AskUserSubmitPayload } from "./ask-user-card";
import { PanelErrorBoundary } from "./panel-error-boundary";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  selectActiveTab,
  selectChatWidthPercent,
  selectDeviceMode,
  selectIsChatOpen,
  selectMobilePanel,
  setActiveTab,
  setChatWidthPercent,
  setDeviceMode,
  setIsChatOpen,
  setMobilePanel,
} from "@/lib/store/slices/editorSlice";

export interface EditorLayoutProps {
  projectId: string;
  projectName: string;
  files: Record<string, string>;
  messages?: import("@/types/chat").ChatMessage[];
  isStreaming?: boolean;
  selectedModelId?: string;
  onSendMessage: (message: string, images?: ImageAttachment[]) => void;
  onStop?: () => void;
  onRetryMessage?: (messageId: string) => void;
  onUpgradePlan?: () => void;
  onSummarizeAndContinue?: (messageId: string) => void;
  onFileChange: (filePath: Record<string, string>) => void;
  activeFile: string;
  onActiveFileChange?: (filePath: string, range?: FileLineRange) => void;
  userName?: string;
  previewPanel: React.ReactNode;
  codeEditorPanel: React.ReactNode;
  historyPanel?: React.ReactNode;
  currentVersion?: number;
  viewingVersion?: number | null;
  onBackToCurrent?: () => void;
  onRestoreViewing?: () => void;
  onRename: (newName: string) => void;
  onDelete: () => void;
  onModelChange: (modelId: string) => void;
  onEffortChange?: (effort: LimestoneEffort) => void;
  onModeChange?: (mode: import("@/types/chat").ChatMode) => void;
  onExecutePlan?: (planContent: string) => void;
  pausedTask?: { taskId: string | null; message: string; totalCostSoFar?: number } | null;
  onResumeTask?: (taskId: string) => void;
    onSubmitFeedback?: (
    messageId: string,
    feedback: "like" | "dislike" | null,
    meta?: { model?: string; hadTools?: boolean },
  ) => Promise<void> | void;
  loadAskUserSet?: (setId: string) => Promise<AskUserQuestionSet>;
  onAskUserSubmit?: (
    setId: string,
    payload: AskUserSubmitPayload,
  ) => Promise<void>;
}

// Constants for the chat panel width as a percentage of the total width
const MIN_CHAT_PERCENTAGE = 18;
const MAX_CHAT_PERCENTAGE = 52;
const DEFAULT_CHAT_PERCENTAGE = 30;

const MIN_CHAT_WIDTH = 260; // Minimum width in pixels when open
const COLLAPSE_THRESHOLD_PX = 130; // Dragging to less than 130px snaps to completely closed

type DragResizeState =
  | { status: "idle" }
  | {
      status: "dragging";
      widthPercent: number;
      isCollapsedPreview: boolean;
      restoreWidthPercent: number;
    };

export const EditorLayout = ({
  projectId,
  projectName,
  files,
  messages,
  isStreaming,
  selectedModelId,
  onSendMessage,
  onStop,
  onRetryMessage,
  onUpgradePlan,
  onSummarizeAndContinue,
  previewPanel,
  codeEditorPanel,
  historyPanel,
  currentVersion,
  viewingVersion,
  onBackToCurrent,
  onModelChange,
  onEffortChange,
  onRename,
  onDelete,
  onModeChange,
  onExecutePlan,
  pausedTask,
  onResumeTask,
  onActiveFileChange,
  userName,
  onSubmitFeedback,
  loadAskUserSet,
  onAskUserSubmit,
}: EditorLayoutProps) => {
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector(selectActiveTab);
  const deviceMode = useAppSelector(selectDeviceMode);
  const chatWidthPercent = useAppSelector(selectChatWidthPercent);
  const isChatOpen = useAppSelector(selectIsChatOpen);
  const mobilePanel = useAppSelector(selectMobilePanel);

  const [dragState, setDragState] = useState<DragResizeState>({ status: "idle" });
  const dragStateRef = useRef<DragResizeState>({ status: "idle" });
  const containerRef = useRef<HTMLDivElement>(null);

  const handleOpenFileInEditor = useCallback(
    (filePath: string, range?: FileLineRange) => {
      onActiveFileChange?.(filePath, range);
      dispatch(setActiveTab("code"));
      dispatch(setMobilePanel("content"));
    },
    [onActiveFileChange, dispatch],
  );

  const isDragging = dragState.status === "dragging";
  const displayedWidthPercent =
    dragState.status === "dragging"
      ? dragState.isCollapsedPreview
        ? 0
        : dragState.widthPercent
      : chatWidthPercent;

  // Monitor container width and adjust min percentage if needed
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const containerWidth = entry.contentRect.width;
        if (containerWidth <= 0 || !isChatOpen) return;

        const minPercent = (MIN_CHAT_WIDTH / containerWidth) * 100;
        if (chatWidthPercent < minPercent) {
          dispatch(setChatWidthPercent(Math.min(minPercent, MAX_CHAT_PERCENTAGE)));
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [isChatOpen, chatWidthPercent, dispatch]);

  // Toggle chat open / closed
  const handleToggleChat = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      dispatch(setMobilePanel(mobilePanel === "chat" ? "content" : "chat"));
      return;
    }

    const nextOpen = !isChatOpen;
    dispatch(setIsChatOpen(nextOpen));
    if (nextOpen && chatWidthPercent < MIN_CHAT_PERCENTAGE) {
      dispatch(setChatWidthPercent(DEFAULT_CHAT_PERCENTAGE));
    }
  }, [chatWidthPercent, dispatch, isChatOpen, mobilePanel]);

  // Keyboard shortcut: Ctrl+B or Cmd+B to toggle chat sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        handleToggleChat();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleToggleChat]);

  const commitDragEnd = useCallback(() => {
    const current = dragStateRef.current;
    if (current.status !== "dragging") return;

    if (current.isCollapsedPreview) {
      dispatch(setIsChatOpen(false));
      dispatch(setChatWidthPercent(current.restoreWidthPercent));
    } else {
      dispatch(setChatWidthPercent(current.widthPercent));
    }

    const idle: DragResizeState = { status: "idle" };
    dragStateRef.current = idle;
    setDragState(idle);
  }, [dispatch]);

  // Pointer drag events for resizing
  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Fallback if setPointerCapture is unsupported
      }
      const initial: DragResizeState = {
        status: "dragging",
        widthPercent: chatWidthPercent,
        isCollapsedPreview: false,
        restoreWidthPercent:
          chatWidthPercent >= MIN_CHAT_PERCENTAGE
            ? chatWidthPercent
            : DEFAULT_CHAT_PERCENTAGE,
      };
      dragStateRef.current = initial;
      setDragState(initial);
    },
    [chatWidthPercent],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const current = dragStateRef.current;
      if (current.status !== "dragging" || !containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const currentWidthPx = event.clientX - containerRect.left;

      if (currentWidthPx < COLLAPSE_THRESHOLD_PX) {
        const next: DragResizeState = {
          ...current,
          isCollapsedPreview: true,
        };
        dragStateRef.current = next;
        setDragState(next);
        return;
      }

      const minPercentFromPx = (MIN_CHAT_WIDTH / containerRect.width) * 100;
      const effectiveMin = Math.max(MIN_CHAT_PERCENTAGE, minPercentFromPx);
      const rawPercent = (currentWidthPx / containerRect.width) * 100;
      const clamped = Math.min(
        MAX_CHAT_PERCENTAGE,
        Math.max(effectiveMin, rawPercent),
      );

      const next: DragResizeState = {
        status: "dragging",
        widthPercent: clamped,
        isCollapsedPreview: false,
        restoreWidthPercent: clamped,
      };
      dragStateRef.current = next;
      setDragState(next);
    },
    [],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if already released
      }
      commitDragEnd();
    },
    [commitDragEnd],
  );

  // Global window safety listeners for pointerup and pointercancel
  useEffect(() => {
    if (!isDragging) return;

    window.addEventListener("pointerup", commitDragEnd);
    window.addEventListener("pointercancel", commitDragEnd);

    return () => {
      window.removeEventListener("pointerup", commitDragEnd);
      window.removeEventListener("pointercancel", commitDragEnd);
    };
  }, [isDragging, commitDragEnd]);

  const handleTabChange = useCallback(
    (tab: import("./editor-tabs").EditorTabValue) => {
      dispatch(setActiveTab(tab));
    },
    [dispatch],
  );

  const handleMobilePanelChange = useCallback(
    (panel: "chat" | "content") => {
      dispatch(setMobilePanel(panel));
    },
    [dispatch],
  );

  const handleDeviceModeChange = useCallback(
    (mode: import("./device-toggle").DeviceMode) => {
      dispatch(setDeviceMode(mode));
    },
    [dispatch],
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <EditorHeader
        projectId={projectId}
        projectName={projectName}
        currentVersion={currentVersion}
        files={files}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        mobilePanel={mobilePanel}
        onMobilePanelChange={handleMobilePanelChange}
        deviceMode={deviceMode}
        onDeviceModeChange={handleDeviceModeChange}
        viewingVersion={viewingVersion}
        onBackToCurrent={onBackToCurrent}
        onRename={onRename}
        onDelete={onDelete}
        isChatOpen={isChatOpen}
        onToggleChat={handleToggleChat}
      />

      {/* Desktop Layout (md:flex) */}
      <div
        className={cn(
          "hidden md:flex flex-1 overflow-hidden min-h-0",
          isDragging && "select-none",
        )}
        ref={containerRef}
      >
        {/* Chat Panel Column */}
        <div
          className={cn(
            "shrink-0 overflow-hidden h-full flex flex-col min-w-0",
            !isDragging && "transition-[width] duration-200 ease-in-out",
            (!isChatOpen || displayedWidthPercent === 0) &&
              "w-0 !min-w-0 border-none pointer-events-none opacity-0",
          )}
          style={{
            width: isChatOpen ? `${displayedWidthPercent}%` : 0,
            minWidth: isChatOpen && displayedWidthPercent > 0 ? MIN_CHAT_WIDTH : 0,
          }}
        >
          <ChatPanel
            messages={messages}
            isStreaming={isStreaming}
            selectedModelId={selectedModelId}
            onModelChange={onModelChange}
            onEffortChange={onEffortChange}
            onSendMessage={onSendMessage}
            onStop={onStop}
            onRetryMessage={onRetryMessage}
            onUpgradePlan={onUpgradePlan}
            onSummarizeAndContinue={onSummarizeAndContinue}
            onModeChange={onModeChange}
            onExecutePlan={onExecutePlan}
            pausedTask={pausedTask}
            onResumeTask={onResumeTask}
            files={files}
            userName={userName}
            onOpenFile={handleOpenFileInEditor}
            onSubmitFeedback={onSubmitFeedback}
            loadAskUserSet={loadAskUserSet}
            onAskUserSubmit={onAskUserSubmit}
          />
        </div>

        {/* Resizer Handle */}
        {(isChatOpen || isDragging) && (
          <div
            className={cn(
              "panel-resize-handle shrink-0 select-none",
              isDragging && "panel-resize-handle--active",
            )}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerMove={handlePointerMove}
            onDoubleClick={handleToggleChat}
            title="Drag to resize, drag left to close, double click to toggle (Ctrl+B)"
          />
        )}

        {/* Right workspace panel (Preview / Code / History) */}
        <div className="relative flex-1 overflow-hidden min-h-0 h-full">
          {activeTab === "preview" && (
            <div className="absolute inset-0">
              <div
                className={cn(
                  "h-full transition-all duration-200",
                  deviceMode !== "desktop"
                    ? "flex items-start justify-center overflow-hidden bg-muted/30 p-6"
                    : "",
                )}
              >
                <div
                  className={cn(
                    "h-full max-w-full duration-200",
                    deviceMode !== "desktop"
                      ? "shrink-0 overflow-hidden rounded-lg border border-border shadow-lg"
                      : "w-full",
                  )}
                  style={
                    deviceMode !== "desktop"
                      ? { width: deviceMode === "tablet" ? 768 : 375 }
                      : undefined
                  }
                >
                  <PanelErrorBoundary name="Preview">
                    {previewPanel}
                  </PanelErrorBoundary>
                </div>
              </div>
            </div>
          )}

          {activeTab === "code" && (
            <div className="absolute inset-0">
              <PanelErrorBoundary name="Code Editor">
                {codeEditorPanel}
              </PanelErrorBoundary>
            </div>
          )}

          {historyPanel && activeTab === "history" && (
            <div className="absolute inset-0 bg-background">
              {historyPanel}
            </div>
          )}

          {isDragging && (
            <div
              className="fixed inset-0 z-50 cursor-col-resize select-none"
              onPointerUp={handlePointerUp}
            />
          )}
        </div>
      </div>

      {/* Mobile Layout (< md) */}
      <div className="flex md:hidden flex-1 overflow-hidden min-h-0 w-full flex-col">
        {mobilePanel === "chat" ? (
          <div className="flex-1 overflow-hidden min-h-0 w-full flex flex-col">
            <ChatPanel
              messages={messages}
              isStreaming={isStreaming}
              selectedModelId={selectedModelId}
              onModelChange={onModelChange}
              onEffortChange={onEffortChange}
              onSendMessage={onSendMessage}
              onStop={onStop}
              onRetryMessage={onRetryMessage}
              onUpgradePlan={onUpgradePlan}
              onSummarizeAndContinue={onSummarizeAndContinue}
              onModeChange={onModeChange}
              onExecutePlan={onExecutePlan}
              pausedTask={pausedTask}
              onResumeTask={onResumeTask}
              files={files}
              userName={userName}
              onOpenFile={handleOpenFileInEditor}
              onSubmitFeedback={onSubmitFeedback}
              loadAskUserSet={loadAskUserSet}
              onAskUserSubmit={onAskUserSubmit}
            />
          </div>
        ) : (
          <div className="relative flex-1 overflow-hidden min-h-0 w-full">
            {activeTab === "preview" && (
              <div className="absolute inset-0">
                <PanelErrorBoundary name="Preview">
                  {previewPanel}
                </PanelErrorBoundary>
              </div>
            )}
            {activeTab === "code" && (
              <div className="absolute inset-0">
                <PanelErrorBoundary name="Code Editor">
                  {codeEditorPanel}
                </PanelErrorBoundary>
              </div>
            )}
            {historyPanel && activeTab === "history" && (
              <div className="absolute inset-0 bg-background">
                {historyPanel}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
