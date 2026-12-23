"use client";

import { EditorLayout } from "@/components/editor/editor-layout";
import { EditorSkeleton } from "@/components/editor/editor-skeleton";
import { PreviewSkeleton } from "@/components/editor/preview-skeleton";
import { VersionTimeline } from "@/components/editor/version-timeline";
import { Skeleton } from "@/components/ui/skeleton";
import { createApiClient, WORKER_URL } from "@/lib/api-client";
import {
  consumeAgentSseStream,
} from "@/lib/chat-stream";
import type { AgentEvent, PausedTaskInfo, StreamEndReason } from "@/types/agent-events";
import { getStreamEndReasonMeta } from "@/lib/agent-stream-reasons";
import {
  DEFAULT_MODEL_ID,
  getModelById,
  LIMESTONE_EFFORT_LABELS,
  type LimestoneEffort,
} from "@/lib/models";
import { cn } from "@/lib/utils";
import { ChatMessage, ChatMode, ImageAttachment } from "@/types/chat";
import type { AskUserQuestionSet } from "@/types/ask-user";
import type { AskUserSubmitPayload } from "@/components/editor/ask-user-card";
import { Project, ProjectFile } from "@/types/project";
import { useAuth, useUser } from "@clerk/nextjs";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import React, { use, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  selectBudgetMonthlyBudgetUsd,
  selectBudgetPlan,
  setBudget,
} from "@/lib/store/slices/budgetSlice";
import {
  selectChatMode,
  selectDiffState,
  selectSelectedEffort,
  selectSelectedModelId,
  selectViewingVersion,
  setActiveProjectId,
  setActiveTab as setReduxActiveTab,
  setDiffState as setReduxDiffState,
  setSelectedEffort,
  setSelectedModelId,
  setRateLimited,
  setChatMode as setReduxChatMode,
  setViewingVersion as setReduxViewingVersion,
  type VersionDiffState,
} from "@/lib/store/slices/editorSlice";
import type { EditorTargetRange } from "@/components/editor/code-editor-panel";
import {
  parseFileDeepLinkFromSearch,
  type FileLineRange,
} from "@/lib/editor/file-deep-link";
import { resolveSafeProjectPath } from "@/lib/editor/path-safety";
import {
  setChatMessages,
  appendChatMessage,
  applyAgentEventToChatMessage,
  markRateLimitRetrying,
  selectChatMessages,
  selectIsStreaming,
  setActiveRunId,
  setIsStreaming as setReduxIsStreaming,
} from "@/lib/store/slices/chatSlice";
import { updateProjectInMemory } from "@/lib/store/slices/projectsSlice";
import {
  selectIsLoadingVersions,
  selectVersionsList,
  setIsLoadingVersions as setReduxIsLoadingVersions,
  setVersions as setReduxVersions,
} from "@/lib/store/slices/versionsSlice";
import { useAutoHeal } from "@/hooks/use-auto-heal";
import { useAutoSave } from "@/hooks/use-auto-save";
import {
  canAutoRetryRateLimit,
  nextRateLimitRetryDelayMs,
  type ClientRunState,
} from "@/lib/editor/chat-turn-machine";

/**
 * Strip markdown code fences from a string.
 * This is useful for stripping code fences from files content before sending to the editor.
 * uses a line-based approach for robustness.
 *
 * @param content - The string to strip code fences from
 * @returns The string without code fences
 */

const PreviewPanel = dynamic(
  () =>
    import("@/components/editor/preview-panel").then((mod) => mod.PreviewPanel),
  { ssr: false, loading: () => <PreviewSkeleton /> },
);

const CodeEditorPanel = dynamic(
  () =>
    import("@/components/editor/code-editor-panel").then(
      (mod) => mod.CodeEditorPanel,
    ),
  { ssr: false, loading: () => <EditorSkeleton /> },
);

const VersionDiff = dynamic(
  () =>
    import("@/components/editor/version-diff").then((mod) => mod.VersionDiff),
  { ssr: false, loading: () => <EditorSkeleton /> },
);

function stripMarkdownFences(content: string): string {
  const lines = content.split("\n");

  // strip opening fence if first line matches ``` lang or '''
  if (lines.length > 0 && /^\s*```[a-zA-Z]*\s*$/.test(lines[0])) {
    lines.shift();
  }

  // strip trailing empty line, then close fence.
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") {
    lines.pop();
  }

  if (lines.length > 0 && /^\s*```\s*$/.test(lines[lines.length - 1])) {
    lines.pop();
  }

  return lines.join("\n");
}

/**
 * Converts a ProjectFiles[] array to a Record<string, string>.
 * This is the format expected by Sandbox and Monaco editor.
 * Also strips any markdown code fences from file content.
 *
 * @param files - Array of ProjectFiles objects from the API
 * @returns Object mapping file paths to their content
 */
function FilesToRecord(files: ProjectFile[]): Record<string, string> {
  const record: Record<string, string> = {};
  if (!Array.isArray(files)) {
    console.warn(
      `[FilesToRecord] non-array input type=${typeof files} constructor=${(files as object)?.constructor?.name ?? "?"
      }`,
    );
    return record;
  }
  for (const file of files) {
    if (!file || typeof file.path !== "string") continue;
    const cleaned = stripMarkdownFences(
      typeof file.content === "string" ? file.content : "",
    );
    if (cleaned !== file.content) {
      console.warn(
        `File ${file.path} content had markdown code fences, which were stripped.`,
      );
    }
    record[file.path] = cleaned;
  }
  return record;
}

/**
 * Converts a Record<string, string> back to a ProjectFiles[] array.
 * Used when sending files to the API.
 *
 * @param record - Object mapping file paths to content
 * @returns Array of ProjectFiles objects.
 */
function RecordToFiles(record: Record<string, string>): ProjectFile[] {
  return Object.entries(record).map(([path, content]) => ({ path, content }));
}

/**
 * Robustly serializes any caught value into a loggable plain object.
 * Does NOT rely on `instanceof Error` because cross-realm / Turbopack errors
 * may fail that check even though they are genuine Error instances (which
 * have non-enumerable `message`, `name`, `stack` properties and would
 * otherwise serialize as `{}`).
 */
function serializeError(err: unknown): {
  message: string;
  name?: string;
  stack?: string;
  cause?: unknown;
  raw?: unknown;
} {
  if (err === null || err === undefined) {
    return { message: "Unknown error (null/undefined)" };
  }
  if (typeof err === "string") {
    return { message: err };
  }
  const e = err as Record<string, unknown>;
  const hasMessage = typeof e.message === "string";
  const hasName = typeof e.name === "string";
  const hasStack = typeof e.stack === "string";
  const hasCause = "cause" in e;
  if (hasMessage || hasName || hasStack) {
    const serialized: {
      message: string;
      name?: string;
      stack?: string;
      cause?: unknown;
    } = {
      message: hasMessage ? (e.message as string) : String(err),
    };
    if (hasName) serialized.name = e.name as string;
    if (hasStack) serialized.stack = e.stack as string;
    if (hasCause) serialized.cause = e.cause;
    return serialized;
  }
  try {
    return { message: String(err), raw: err };
  } catch {
    return { message: "Unserializable error value" };
  }
}

const EditorPage = ({ params }: { params: Promise<{ projectId: string }> }) => {
  const { projectId } = use(params);
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const dispatch = useAppDispatch();

  // Single source of truth selectors from Redux
  const messages = useAppSelector(selectChatMessages);
  const isStreaming = useAppSelector(selectIsStreaming);
  const chatMode = useAppSelector(selectChatMode);
  const currentModelId = useAppSelector(selectSelectedModelId);
  const versions = useAppSelector(selectVersionsList);
  const isLoadingVersions = useAppSelector(selectIsLoadingVersions);
  const userPlan = useAppSelector(selectBudgetPlan);
  const monthlyBudgetUsd = useAppSelector(selectBudgetMonthlyBudgetUsd);
  const viewingVersion = useAppSelector(selectViewingVersion);
  const diffState = useAppSelector(selectDiffState);
  const selectedEffort = useAppSelector(selectSelectedEffort);

  /** Mirror of isStreaming as a ref to avoid stale closures in async callbacks */
  const isStreamingRef = useRef(false);
  useEffect(() => {
    isStreamingRef.current = isStreaming;
  }, [isStreaming]);

  const messagesRef = useRef<ChatMessage[]>(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  /**
   * Storing a pending prompt from sessionStorage (set during project creation).
   * Consumed once after the editor finishes loading to auto-send the first message.
   */
  const pendingPromptRef = useRef<string | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState<string>("src/App.tsx");
  const [activeFileRange, setActiveFileRange] =
    useState<EditorTargetRange | null>(null);
  const [pausedTask, setPausedTask] = useState<PausedTaskInfo | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [rateLimitedUntil, setRateLimitedUntil] = useState<number | null>(null);

  /** Save files for the current version — used to restore when exiting history view. */
  const currentFilesRef = useRef<Record<string, string>>({});

  /** Per-run lifecycle state machine: runId -> "active" | "stopping" | "superseded" */
  const runStateMapRef = useRef<Map<string, ClientRunState>>(new Map());
  const activeRunIdRef = useRef<string | null>(null);
  const activeAiMessageIdRef = useRef<string | null>(null);
  const streamAbortControllerRef = useRef<AbortController | null>(null);
  const rateLimitTimerRef = useRef<number | null>(null);

  const setViewingVersion = useCallback(
    (v: number | null) => {
      dispatch(setReduxViewingVersion(v));
    },
    [dispatch],
  );

  const setDiffState = useCallback(
    (next: VersionDiffState | null) => {
      dispatch(setReduxDiffState(next));
    },
    [dispatch],
  );

  const setChatMode = useCallback(
    (mode: ChatMode) => {
      dispatch(setReduxChatMode(mode));
    },
    [dispatch],
  );

  const rangeNonceRef = useRef(0);

  const handleActiveFileChange = useCallback(
    (filePath: string, range?: FileLineRange) => {
      const safe = resolveSafeProjectPath(filePath);
      if (!safe.valid || !safe.normalizedPath) {
        console.warn("[EditorPage] Blocked invalid file path:", filePath);
        return;
      }
      setActiveFile(safe.normalizedPath);
      rangeNonceRef.current += 1;
      setActiveFileRange({
        path: safe.normalizedPath,
        startLine: range?.startLine,
        endLine: range?.endLine,
        nonce: rangeNonceRef.current,
      });
    },
    [],
  );

  useEffect(() => {
    const onPopState = () => {
      const target = parseFileDeepLinkFromSearch(window.location.search);
      if (!target) return;
      const safe = resolveSafeProjectPath(target.path, currentFilesRef.current);
      if (!safe.valid || !safe.normalizedPath || !safe.existsInProject) return;
      handleActiveFileChange(safe.normalizedPath, {
        startLine: target.startLine,
        endLine: target.endLine,
      });
      dispatch(setReduxActiveTab("code"));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dispatch, handleActiveFileChange]);

  /**
   * Tick when rate-limited and listen for global "rate-limited" events from api-client.
   */
  useEffect(() => {
    const onRateLimitedEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<{ retryAfter?: number }>).detail;
      const retryAfter = detail?.retryAfter ?? 60;
      setRateLimitedUntil(Date.now() + retryAfter * 1000);
      dispatch(setRateLimited({ isLimited: true, retryAfter }));
    };
    window.addEventListener("rate-limited", onRateLimitedEvent);
    return () => window.removeEventListener("rate-limited", onRateLimitedEvent);
  }, [dispatch]);

  useEffect(() => {
    if (rateLimitedUntil === null) return;
    const remainingMs = Math.max(0, rateLimitedUntil - Date.now());
    const timer = window.setTimeout(() => {
      setRateLimitedUntil(null);
      dispatch(setRateLimited({ isLimited: false, retryAfter: 0 }));
    }, remainingMs);
    return () => window.clearTimeout(timer);
  }, [rateLimitedUntil, dispatch]);

  const refreshVersion = useCallback(async () => {
    try {
      const client = createApiClient(getToken);
      const response = await client.versions.list(projectId);
      dispatch(setReduxVersions(response.versions));
    } catch (err) {
      const s = serializeError(err);
      console.error(
        `[RefreshVersions] projectId=${projectId} message=${JSON.stringify(
          s.message,
        )} name=${JSON.stringify(s.name || "")}`,
      );
      if (s.stack) console.error(`[RefreshVersions] stack:\n${s.stack}`);
    }
  }, [getToken, projectId, dispatch]);

  const performAutoSave = useCallback(
    async (filesToSave: Record<string, string>): Promise<boolean> => {
      try {
        const client = createApiClient(getToken);
        const filesArray = RecordToFiles(filesToSave);
        const response = await client.versions.saveManual(projectId, filesArray);

        if (response.version) {
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  currentVersion: response.version!.versionNumber,
                  updatedAt: new Date().toISOString(),
                }
              : prev,
          );
          toast.success(`Changes saved (v${response.version.versionNumber})`, {
            duration: 2000,
          });
          void refreshVersion();
          return true;
        }
        return false;
      } catch (err) {
        const s = serializeError(err);
        console.error(`[AutoSave] projectId=${projectId} failed:`, s);
        toast.error("Auto-save failed to save latest changes");
        throw err;
      }
    },
    [getToken, projectId, refreshVersion],
  );

  const { syncSavedSnapshot, scheduleAutoSave } = useAutoSave({
    projectId,
    isReadOnly: viewingVersion !== null,
    onSaveFiles: performAutoSave,
  });

  const handleFilesChange = useCallback(
    (newFiles: Record<string, string>) => {
      scheduleAutoSave(newFiles);
    },
    [scheduleAutoSave],
  );

  const sendMessageRef = useRef<
    | ((
        content: string,
        images?: ImageAttachment[],
        isAutoHeal?: boolean,
        modeOverride?: ChatMode,
        approvedPlan?: string,
      ) => Promise<void>)
    | null
  >(null);

  const handleAutoHealOverloaded = useCallback(() => {
    const systemMsg: ChatMessage = {
      id: `system-${Date.now()}-autoheal-overloaded`,
      role: "system",
      content:
        "Auto-fix couldn't resolve the error after 3 attempts. Please describe what you're trying to build so I can help.",
      timestamp: new Date().toISOString(),
    };
    dispatch(appendChatMessage(systemMsg));
  }, [dispatch]);

  const handleDispatchAutoHeal = useCallback((healPrompt: string) => {
    void sendMessageRef.current?.(healPrompt, undefined, true);
  }, []);

  const {
    reportPreviewError,
    markReady: markAutoHealReady,
    markGenerationCompleted: markAutoHealGenerationCompleted,
    markManualUserPrompt: markAutoHealManualUserPrompt,
    markHealTurnFinished,
  } = useAutoHeal({
    isStreamingRef,
    onDispatchHeal: handleDispatchAutoHeal,
    onOverloaded: handleAutoHealOverloaded,
  });

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : "/dashboard";
      const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(currentPath)}`;
      console.log(
        `[project/${projectId}] Unauthenticated user, redirecting to: ${signInUrl}`,
      );
      router.replace(signInUrl);
      return;
    }
    if (!projectId) {
      return router.replace("/dashboard");
    }

    const loadProject = async () => {
      dispatch(setReduxIsLoadingVersions(true));
      try {
        const client = createApiClient(getToken);

        const [ProjectResponse, FilesResponse] = await Promise.all([
          client.projects.get(projectId),
          client.projects.getFiles(projectId),
        ]);

        const projectData = ProjectResponse.project;
        setProject(projectData);

        const filesRecord = FilesToRecord(FilesResponse.files);
        setFiles(filesRecord);
        currentFilesRef.current = filesRecord;
        syncSavedSnapshot(filesRecord);

        const deepLinkTarget =
          typeof window !== "undefined"
            ? parseFileDeepLinkFromSearch(window.location.search)
            : null;

        const filesPaths = Array.isArray(FilesResponse.files)
          ? FilesResponse.files
              .map((f) => f?.path)
              .filter((p): p is string => typeof p === "string")
          : [];
        if (
          deepLinkTarget &&
          Object.prototype.hasOwnProperty.call(filesRecord, deepLinkTarget.path)
        ) {
          handleActiveFileChange(deepLinkTarget.path, {
            startLine: deepLinkTarget.startLine,
            endLine: deepLinkTarget.endLine,
          });
          dispatch(setReduxActiveTab("code"));
        } else if (filesPaths.includes("src/App.tsx")) {
          setActiveFile("src/App.tsx");
        } else if (filesPaths.length > 0) {
          setActiveFile(filesPaths[0]);
        }

        // Sync core editor state to Redux
        const resolvedModelId =
          getModelById(projectData.model || DEFAULT_MODEL_ID)?.id ??
          DEFAULT_MODEL_ID;
        dispatch(setActiveProjectId(projectId));
        dispatch(setSelectedModelId(resolvedModelId));
        if (projectData.readOnly) {
          toast.info(
            "This project is read-only because your plan's active project limit was exceeded. Upgrade or delete an older project to edit.",
          );
        }
        dispatch(setReduxViewingVersion(null));
        dispatch(setReduxDiffState(null));

        const [ChatSettled, VersionSettled, BudgetSettled] = await Promise.allSettled([
          client.chats.getHistory(projectId),
          client.versions.list(projectId),
          client.budget.get(),
        ]);

        if (ChatSettled.status === "fulfilled") {
          const sanitizedMessages = (ChatSettled.value.messages ?? []).map((msg) => ({
            ...msg,
            images: Array.isArray(msg.images) ? msg.images : undefined,
          }));
          dispatch(setChatMessages(sanitizedMessages));
        } else {
          console.warn(`[ProjectLoad] Chat history fetch non-fatal error for ${projectId}:`, ChatSettled.reason);
          dispatch(setChatMessages([]));
        }

        if (VersionSettled.status === "fulfilled") {
          dispatch(setReduxVersions(VersionSettled.value.versions ?? []));
        } else {
          console.warn(`[ProjectLoad] Versions list fetch non-fatal error for ${projectId}:`, VersionSettled.reason);
          dispatch(setReduxVersions([]));
        }

        if (BudgetSettled.status === "fulfilled") {
          const budget = BudgetSettled.value;
          dispatch(
            setBudget({
              plan: budget.plan,
              balanceUsd: budget.balanceUsd,
              monthlyBudgetUsd: budget.monthlyBudgetUsd,
              percentRemaining: budget.percentRemaining,
              periodStart: budget.periodStart,
              periodEnd: budget.periodEnd,
              planExpiresAt: budget.planExpiresAt,
            }),
          );
        } else {
          console.warn(`[ProjectLoad] Budget fetch non-fatal error for ${projectId}:`, BudgetSettled.reason);
          dispatch(
            setBudget({
              plan: "free",
              balanceUsd: 1.0,
              monthlyBudgetUsd: 1.0,
              percentRemaining: 100,
              periodStart: "",
              periodEnd: "",
              planExpiresAt: null,
            }),
          );
        }

        try {
          const storageKey = `pendingPrompt:${projectId}`;
          const pending = sessionStorage.getItem(storageKey);
          if (pending) {
            pendingPromptRef.current = pending;
            sessionStorage.removeItem(storageKey);
          }
        } catch (storageErr) {
          const ser = serializeError(storageErr);
          console.warn(
            `[SessionStorage] pendingPrompt read failed projectId=${projectId} message=${JSON.stringify(
              ser.message,
            )}`,
          );
          if (ser.stack) console.warn(`[SessionStorage] stack:\n${ser.stack}`);
        }
      } catch (loadErr) {
        const serialized = serializeError(loadErr);
        console.error(
          `[ProjectLoad] projectId=${projectId} message=${JSON.stringify(serialized.message)} name=${JSON.stringify(serialized.name || "")} cause=${JSON.stringify((serialized.cause as unknown) ?? null)}`,
        );
        if (serialized.stack) {
          console.error(`[ProjectLoad] stack:\n${serialized.stack}`);
        } else {
          console.error("[ProjectLoad] raw error:", loadErr);
        }
        toast.error(
          `Failed to load project: ${serialized.message || "Unknown error"}`,
        );
        router.replace("/dashboard");
      } finally {
        setTimeout(() => {
          setIsLoading(false);
          dispatch(setReduxIsLoadingVersions(false));
          markAutoHealReady();
        }, 500);
      }
    };

    loadProject();
  }, [projectId, getToken, router, isLoaded, isSignedIn, dispatch, syncSavedSnapshot, markAutoHealReady, handleActiveFileChange]);

  const projectName = project?.name ?? "Undefined Project";

  const handleModelChange = useCallback(
    async (modelId: string) => {
      setProject((prev) => (prev ? { ...prev, model: modelId } : prev));
      dispatch(setSelectedModelId(modelId));
      dispatch(updateProjectInMemory({ id: projectId, changes: { model: modelId } }));

      try {
        const client = createApiClient(getToken);
        await client.projects.update(projectId, { model: modelId });
        toast.success(`Model changed to ${modelId}`);
      } catch (err) {
        const s = serializeError(err);
        console.warn(
          `[ModelChange] Could not persist model update to server for projectId=${projectId}:`,
          s,
        );
        toast.info(`Active model set to ${modelId}`);
      }
    },
    [getToken, projectId, dispatch],
  );
  const handleEffortChange = useCallback(
    async (effort: LimestoneEffort) => {
      dispatch(setSelectedEffort(effort));
      setProject((prev) => (prev ? { ...prev, model: "limestone" } : prev));
      dispatch(setSelectedModelId("limestone"));
      toast.success(`Limestone effort set to ${LIMESTONE_EFFORT_LABELS[effort]}`);
    },
    [dispatch],
  );
  const handleRename = useCallback(
    async (newName: string) => {
      if (!newName || !newName.trim()) {
        toast.error("Project name cannot be empty");
        return;
      }
      const trimmed = newName.trim();
      const oldName = project?.name;
      setProject((prev) => (prev ? { ...prev, name: trimmed } : prev));

      try {
        const client = createApiClient(getToken);
        await client.projects.update(projectId, { name: trimmed });
        toast.success("Project renamed successfully");
      } catch (err) {
        const s = serializeError(err);
        console.error(`[Rename] projectId=${projectId} failed:`, s);
        setProject((prev) =>
          prev ? { ...prev, name: oldName ?? prev.name } : prev,
        );
        toast.error("Failed to rename project");
      }
    },
    [getToken, projectId, project?.name],
  );
  const handleDelete = useCallback(async () => {
    try {
      const client = createApiClient(getToken);
      await client.projects.delete(projectId);
      toast.success("Project deleted successfully");
      router.replace("/dashboard");
    } catch (err) {
      const s = serializeError(err);
      console.error(`[Delete] projectId=${projectId} failed:`, s);
      toast.error("Failed to delete project");
    }
  }, [getToken, projectId, router]);
  const streamTurnRef = useRef<
    | ((
        aiMessageId: string,
        params: {
          content: string;
          images?: ImageAttachment[];
          mode: ChatMode;
          approvedPlan?: string;
        },
        retryAttempt?: number,
      ) => Promise<void>)
    | null
  >(null);
  const turnRequestMapRef = useRef<
    Map<
      string,
      {
        content: string;
        images?: ImageAttachment[];
        mode: ChatMode;
        approvedPlan?: string;
      }
    >
  >(new Map());

  // Batch high-frequency text deltas onto requestAnimationFrame (~60 Hz max)
  // and flush immediately before any structural/terminal event.
  const pendingDeltaRef = useRef<{ aiMessageId: string; text: string } | null>(null);
  const deltaRafRef = useRef<number | null>(null);
  const runSeqMapRef = useRef<Map<string, number>>(new Map());

  const flushPendingDelta = useCallback(() => {
    if (deltaRafRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(deltaRafRef.current);
      deltaRafRef.current = null;
    }
    const pending = pendingDeltaRef.current;
    if (!pending) return;
    pendingDeltaRef.current = null;
    dispatch(
      applyAgentEventToChatMessage({
        id: pending.aiMessageId,
        event: { type: "phase_delta", phase: "text", text: pending.text },
        now: Date.now(),
      }),
    );
  }, [dispatch]);

  const applyEventToMessage = useCallback(
    (aiMessageId: string, event: AgentEvent) => {
      if (event.type === "phase_delta" && event.phase === "text") {
        const current = pendingDeltaRef.current;
        if (current && current.aiMessageId === aiMessageId) {
          current.text += event.text;
        } else {
          if (current) flushPendingDelta();
          pendingDeltaRef.current = { aiMessageId, text: event.text };
        }
        if (deltaRafRef.current === null && typeof window !== "undefined") {
          deltaRafRef.current = window.requestAnimationFrame(() => {
            deltaRafRef.current = null;
            flushPendingDelta();
          });
        }
        return;
      }

      flushPendingDelta();
      dispatch(
        applyAgentEventToChatMessage({
          id: aiMessageId,
          event,
          now: Date.now(),
        }),
      );
    },
    [dispatch, flushPendingDelta],
  );

  const syncWorkspaceAfterDone = useCallback(
    async (refreshFiles: boolean) => {
      if (!getToken || !projectId) return;
      const client = createApiClient(getToken);
      const tasks: Promise<unknown>[] = [client.budget.get()];
      if (refreshFiles) {
        tasks.push(client.projects.getFiles(projectId), refreshVersion());
      }
      const results = await Promise.allSettled(tasks);

      const budgetSettled = results[0] as PromiseSettledResult<
        Awaited<ReturnType<typeof client.budget.get>>
      >;
      if (budgetSettled.status === "fulfilled") {
        const b = budgetSettled.value;
        dispatch(
          setBudget({
            plan: b.plan,
            balanceUsd: b.balanceUsd,
            monthlyBudgetUsd: b.monthlyBudgetUsd,
            percentRemaining: b.percentRemaining,
            periodStart: b.periodStart,
            periodEnd: b.periodEnd,
            planExpiresAt: b.planExpiresAt,
          }),
        );
      }

      if (refreshFiles) {
        const filesSettled = results[1] as PromiseSettledResult<
          Awaited<ReturnType<typeof client.projects.getFiles>>
        >;
        if (filesSettled?.status === "fulfilled") {
          const newFiles = FilesToRecord(filesSettled.value.files);
          setFiles(newFiles);
          currentFilesRef.current = newFiles;
          syncSavedSnapshot(newFiles);
          markAutoHealGenerationCompleted();
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  currentVersion:
                    filesSettled.value.version ?? prev.currentVersion + 1,
                  updatedAt: new Date().toISOString(),
                }
              : prev,
          );
        }
      }
    },
    [dispatch, getToken, markAutoHealGenerationCompleted, projectId, refreshVersion, syncSavedSnapshot],
  );

  const handleStopGeneration = useCallback(async () => {
    const runId = activeRunIdRef.current;
    const aiMessageId = activeAiMessageIdRef.current;

    if (rateLimitTimerRef.current !== null) {
      window.clearTimeout(rateLimitTimerRef.current);
      rateLimitTimerRef.current = null;
    }

    if (runId) {
      runStateMapRef.current.set(runId, "stopping");
    }

    if (aiMessageId) {
      applyEventToMessage(aiMessageId, {
        type: "done",
        reason: "user_stopped",
        retryable: true,
      });
    }

    dispatch(setReduxIsStreaming(false));
    dispatch(setActiveRunId(null));
    isStreamingRef.current = false;

    try {
      if (runId && getToken) {
        const token = await getToken();
        if (token) {
          await fetch(`${WORKER_URL}/api/agent/stop/${runId}`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ projectId }),
          }).catch(() => {});
        }
      }
    } finally {
      streamAbortControllerRef.current?.abort();
      streamAbortControllerRef.current = null;
      activeRunIdRef.current = null;
    }
  }, [applyEventToMessage, dispatch, getToken, projectId]);

  const handleResumeTask = useCallback(
    async (taskId: string) => {
      if (!getToken || !projectId) return;
      dispatch(setReduxIsStreaming(true));
      isStreamingRef.current = true;
      setPausedTask(null);

      const aiMessageId = `msg-${Date.now()}-assistant`;
      const aiMessage: ChatMessage = {
        id: aiMessageId,
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        mode: chatMode,
      };
      dispatch(appendChatMessage(aiMessage));

      const abortController = new AbortController();
      streamAbortControllerRef.current = abortController;
      activeAiMessageIdRef.current = aiMessageId;
      let runId = crypto.randomUUID();
      activeRunIdRef.current = runId;
      runStateMapRef.current.set(runId, "active");

      try {
        const token = await getToken();
        const response = await fetch(
          `${WORKER_URL}/api/chat/${projectId}/resume`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ taskId, maxCostUsd: 2.0 }),
            signal: abortController.signal,
          },
        );

        const headerRunId = response.headers.get("X-Run-Id");
        if (headerRunId) {
          runStateMapRef.current.delete(runId);
          runId = headerRunId;
          activeRunIdRef.current = headerRunId;
          runStateMapRef.current.set(headerRunId, "active");
          dispatch(setActiveRunId(headerRunId));
        }

        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error((errBody as { error?: string }).error || `HTTP ${response.status}`);
        }

        const doneEvent = await consumeAgentSseStream({
          response,
          initialLastSeq: runSeqMapRef.current.get(runId) ?? 0,
          onSeq: (seq) => runSeqMapRef.current.set(runId, seq),
          wasStopRequested: () => runStateMapRef.current.get(runId) === "stopping",
          wasSuperseded: () => runStateMapRef.current.get(runId) === "superseded",
          onEvent: (evt) => applyEventToMessage(aiMessageId, evt),
        });

        if (doneEvent.type === "done") {
          if (doneEvent.pausedTask) {
            setPausedTask(doneEvent.pausedTask);
          }
          if (
            doneEvent.reason === "completed" ||
            doneEvent.reason === "max_output_tokens" ||
            doneEvent.reason === "tool_use_limit"
          ) {
            await syncWorkspaceAfterDone(chatMode === "agent");
          }
        }
      } catch (err: unknown) {
        const runState = runStateMapRef.current.get(runId);
        if (runState === "stopping") {
          applyEventToMessage(aiMessageId, {
            type: "done",
            reason: "user_stopped",
            retryable: true,
          });
        } else if (runState === "superseded") {
          applyEventToMessage(aiMessageId, {
            type: "done",
            reason: "superseded",
            retryable: false,
          });
        } else {
          const msg = err instanceof Error ? err.message : "Resume failed";
          applyEventToMessage(aiMessageId, {
            type: "done",
            reason: "connection_lost",
            message: msg,
            retryable: true,
          });
          toast.error(msg);
        }
      } finally {
        runStateMapRef.current.delete(runId);
        dispatch(setReduxIsStreaming(false));
        dispatch(setActiveRunId(null));
        isStreamingRef.current = false;
        streamAbortControllerRef.current = null;
        activeRunIdRef.current = null;
      }
    },
    [applyEventToMessage, chatMode, dispatch, getToken, projectId, syncWorkspaceAfterDone],
  );

  /** Loads a stored question set for the card (owner + flag gated on the worker). */
  const loadAskUserSet = useCallback(
    async (setId: string): Promise<AskUserQuestionSet> => {
      if (!getToken || !projectId) throw new Error("Not ready");
      const token = await getToken();
      const response = await fetch(
        `${WORKER_URL}/api/chat/${projectId}/ask-user/${setId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        throw new Error(`Could not load the design questions (HTTP ${response.status})`);
      }
      return (await response.json()) as AskUserQuestionSet;
    },
    [getToken, projectId],
  );

  /** Submits answers and streams the resumed turn (design section 5, step 3). */
  const handleAskUserSubmit = useCallback(
    async (setId: string, payload: AskUserSubmitPayload) => {
      if (!getToken || !projectId) return;
      const token = await getToken();
      const response = await fetch(
        `${WORKER_URL}/api/chat/${projectId}/ask-user/${setId}/answer`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(
          (errBody as { error?: string }).error || `HTTP ${response.status}`,
        );
      }

      // Duplicate submission returns JSON and starts no new turn.
      const contentType = response.headers.get("Content-Type") ?? "";
      if (!contentType.includes("text/event-stream")) {
        return;
      }

      // Resumed turn: stream it into a fresh assistant message, like a resume.
      dispatch(setReduxIsStreaming(true));
      isStreamingRef.current = true;

      const aiMessageId = `msg-${Date.now()}-assistant`;
      const aiMessage: ChatMessage = {
        id: aiMessageId,
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        mode: chatMode,
      };
      dispatch(appendChatMessage(aiMessage));

      const abortController = new AbortController();
      streamAbortControllerRef.current = abortController;
      activeAiMessageIdRef.current = aiMessageId;
      let runId = response.headers.get("X-Run-Id") ?? crypto.randomUUID();
      activeRunIdRef.current = runId;
      runStateMapRef.current.set(runId, "active");

      try {
        const doneEvent = await consumeAgentSseStream({
          response,
          initialLastSeq: runSeqMapRef.current.get(runId) ?? 0,
          onSeq: (seq) => runSeqMapRef.current.set(runId, seq),
          wasStopRequested: () => runStateMapRef.current.get(runId) === "stopping",
          wasSuperseded: () => runStateMapRef.current.get(runId) === "superseded",
          onEvent: (evt) => applyEventToMessage(aiMessageId, evt),
        });

        if (
          doneEvent.type === "done" &&
          (doneEvent.reason === "completed" ||
            doneEvent.reason === "max_output_tokens" ||
            doneEvent.reason === "tool_use_limit")
        ) {
          await syncWorkspaceAfterDone(chatMode === "agent");
        }
      } finally {
        runStateMapRef.current.delete(runId);
        dispatch(setReduxIsStreaming(false));
        dispatch(setActiveRunId(null));
        isStreamingRef.current = false;
        streamAbortControllerRef.current = null;
        activeAiMessageIdRef.current = null;
        activeRunIdRef.current = null;
      }
    },
    [
      applyEventToMessage,
      chatMode,
      dispatch,
      getToken,
      projectId,
      syncWorkspaceAfterDone,
    ],
  );

  const handleBackToCurrent = useCallback(() => {
    setViewingVersion(null);
    setFiles(currentFilesRef.current);
    setDiffState(null);
    toast.info("Returned to current version");
  }, [setDiffState, setViewingVersion]);

  const streamTurn = useCallback(
    async (
      aiMessageId: string,
      params: {
        content: string;
        images?: ImageAttachment[];
        mode: ChatMode;
        approvedPlan?: string;
      },
      retryAttempt = 0,
    ) => {
      if (streamAbortControllerRef.current) {
        if (activeRunIdRef.current) {
          runStateMapRef.current.set(activeRunIdRef.current, "superseded");
        }
        if (activeAiMessageIdRef.current) {
          applyEventToMessage(activeAiMessageIdRef.current, {
            type: "done",
            reason: "superseded",
            retryable: false,
          });
        }
        streamAbortControllerRef.current.abort();
        streamAbortControllerRef.current = null;
      }

      const runId = crypto.randomUUID();
      runStateMapRef.current.set(runId, "active");
      activeRunIdRef.current = runId;
      activeAiMessageIdRef.current = aiMessageId;
      dispatch(setActiveRunId(runId));

      const abortController = new AbortController();
      streamAbortControllerRef.current = abortController;

      dispatch(setReduxIsStreaming(true));
      isStreamingRef.current = true;

      let scheduledAutoRetry = false;

      try {
        const token = await getToken();
        if (!token) {
          throw new Error("Not authenticated");
        }

        const response = await fetch(`${WORKER_URL}/api/chat/${projectId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message: params.content,
            model: currentModelId,
            effort: selectedEffort,
            images:
              params.images && params.images.length > 0
                ? params.images
                : undefined,
            mode: params.mode,
            approvedPlan: params.approvedPlan,
            runId,
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const errorBody = await response.json().catch(() => ({
            error: "Request Error",
          }));
          const typed = errorBody as {
            error?: string;
            retryAfter?: number;
          };

          let reason: StreamEndReason = "server_error";
          if (response.status === 429) {
            reason = "rate_limited";
            const retryAfter = typed.retryAfter ?? 60;
            setRateLimitedUntil(Date.now() + retryAfter * 1000);
            dispatch(setRateLimited({ isLimited: true, retryAfter }));
            window.dispatchEvent(
              new CustomEvent("rate-limited", { detail: { retryAfter } }),
            );
          } else if (response.status === 402) {
            reason = "budget_exhausted";
            dispatch(
              setBudget({
                plan: userPlan,
                balanceUsd: 0,
                monthlyBudgetUsd,
                percentRemaining: 0,
                periodStart: "",
                periodEnd: "",
                planExpiresAt: null,
              }),
            );
          } else if (response.status >= 400 && response.status < 500) {
            reason = "api_error";
          }

          const meta = getStreamEndReasonMeta(reason);
          applyEventToMessage(aiMessageId, {
            type: "done",
            reason,
            message: typed.error || `HTTP ${response.status}`,
            retryable: meta.retryableDefault,
          });
          return;
        }

        const terminal = await consumeAgentSseStream({
          response,
          initialLastSeq: runSeqMapRef.current.get(runId) ?? 0,
          onSeq: (seq) => runSeqMapRef.current.set(runId, seq),
          wasStopRequested: () => runStateMapRef.current.get(runId) === "stopping",
          wasSuperseded: () => runStateMapRef.current.get(runId) === "superseded",
          onEvent: (event) => {
            applyEventToMessage(aiMessageId, event);
          },
        });

        if (terminal.type === "done") {
          if (terminal.pausedTask) {
            setPausedTask(terminal.pausedTask);
          }
          if (
            terminal.reason === "completed" ||
            terminal.reason === "max_output_tokens" ||
            terminal.reason === "tool_use_limit"
          ) {
            await syncWorkspaceAfterDone(params.mode === "agent");
          } else if (terminal.reason === "budget_exhausted") {
            dispatch(
              setBudget({
                plan: userPlan,
                balanceUsd: 0,
                monthlyBudgetUsd,
                percentRemaining: 0,
                periodStart: "",
                periodEnd: "",
                planExpiresAt: null,
              }),
            );
          } else if (terminal.reason === "rate_limited") {
            setRateLimitedUntil(Date.now() + 10000);
            dispatch(setRateLimited({ isLimited: true, retryAfter: 10 }));
            await syncWorkspaceAfterDone(false);
            if (
              canAutoRetryRateLimit({
                retryable: terminal.retryable,
                retryAttempt,
                runState: runStateMapRef.current.get(runId),
              })
            ) {
              scheduledAutoRetry = true;
              const nextAttempt = retryAttempt + 1;
              const delayMs = nextRateLimitRetryDelayMs(retryAttempt);
              dispatch(
                markRateLimitRetrying({ id: aiMessageId, attempt: nextAttempt }),
              );
              rateLimitTimerRef.current = window.setTimeout(() => {
                rateLimitTimerRef.current = null;
                void streamTurnRef.current?.(aiMessageId, params, nextAttempt);
              }, delayMs);
            }
          } else {
            await syncWorkspaceAfterDone(false);
          }
        }
      } catch (error) {
        const runState = runStateMapRef.current.get(runId);
        if (runState === "stopping") {
          applyEventToMessage(aiMessageId, {
            type: "done",
            reason: "user_stopped",
            retryable: true,
          });
        } else if (runState === "superseded") {
          applyEventToMessage(aiMessageId, {
            type: "done",
            reason: "superseded",
            retryable: false,
          });
        } else {
          const serializedErr = serializeError(error);
          const errorMessage = serializedErr.message || "Lost connection";
          applyEventToMessage(aiMessageId, {
            type: "done",
            reason: "connection_lost",
            message: errorMessage,
            retryable: true,
          });
        }
      } finally {
        runStateMapRef.current.delete(runId);
        if (!scheduledAutoRetry) {
          dispatch(setReduxIsStreaming(false));
          dispatch(setActiveRunId(null));
          isStreamingRef.current = false;
          if (streamAbortControllerRef.current === abortController) {
            streamAbortControllerRef.current = null;
          }
          if (activeRunIdRef.current === runId) {
            activeRunIdRef.current = null;
          }
          markHealTurnFinished();
        }
      }
    },
    [
      applyEventToMessage,
      currentModelId,
      dispatch,
      getToken,
      markHealTurnFinished,
      monthlyBudgetUsd,
      projectId,
      selectedEffort,
      syncWorkspaceAfterDone,
      userPlan,
    ],
  );

  useEffect(() => {
    streamTurnRef.current = streamTurn;
  }, [streamTurn]);

  const handleSendMessage = useCallback(
    async (
      content: string,
      images?: ImageAttachment[],
      isAutoHeal?: boolean,
      modeOverride?: ChatMode,
      approvedPlan?: string,
    ) => {
      const activeMode = modeOverride || chatMode;
      setPausedTask(null);

      if (!isAutoHeal) {
        markAutoHealManualUserPrompt();
      }

      if (viewingVersion !== null) {
        handleBackToCurrent();
      }

      const userMessage: ChatMessage = {
        id: `msg-${Date.now()}-user`,
        role: "user",
        content,
        timestamp: new Date().toISOString(),
        images: images && images.length > 0 ? images : undefined,
        mode: activeMode,
      };

      const aiMessageId = `msg-${Date.now() + 1}-assistant`;
      const aiMessage: ChatMessage = {
        id: aiMessageId,
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        model: currentModelId,
        mode: activeMode,
      };

      const reqParams = { content, images, mode: activeMode, approvedPlan };
      turnRequestMapRef.current.set(aiMessageId, reqParams);

      dispatch(appendChatMessage(userMessage));
      dispatch(appendChatMessage(aiMessage));

      await streamTurn(aiMessageId, reqParams, 0);
    },
    [
      chatMode,
      currentModelId,
      dispatch,
      handleBackToCurrent,
      markAutoHealManualUserPrompt,
      streamTurn,
      viewingVersion,
    ],
  );

  useEffect(() => {
    sendMessageRef.current = handleSendMessage;
  }, [handleSendMessage]);

  const handleRetryMessage = useCallback(
    (messageId: string) => {
      const stored = turnRequestMapRef.current.get(messageId);
      if (stored) {
        void handleSendMessage(
          stored.content,
          stored.images,
          false,
          stored.mode,
          stored.approvedPlan,
        );
        return;
      }

      const currentMessages = messagesRef.current;
      const idx = currentMessages.findIndex((m) => m.id === messageId);
      if (idx > 0) {
        for (let i = idx - 1; i >= 0; i--) {
          if (currentMessages[i].role === "user") {
            void handleSendMessage(
              currentMessages[i].content,
              currentMessages[i].images,
              false,
              currentMessages[i].mode ?? chatMode,
            );
            return;
          }
        }
      }
    },
    [chatMode, handleSendMessage],
  );

  const handleUpgradePlan = useCallback(() => {
    router.push("/pricing");
  }, [router]);

  const handleSummarizeAndContinue = useCallback(() => {
    void handleSendMessage(
      "Summarize our progress so far concisely and continue from where we left off.",
      undefined,
      false,
      chatMode,
    );
  }, [chatMode, handleSendMessage]);

  const handleSubmitFeedback = useCallback(
    async (
      messageId: string,
      feedback: "like" | "dislike" | null,
      meta?: { model?: string; hadTools?: boolean },
    ) => {
      const client = createApiClient(getToken);
      await client.chats.submitFeedback(projectId, messageId, {
        feedback,
        model: meta?.model,
        hadTools: meta?.hadTools,
      });
    },
    [getToken, projectId],
  );

  const handlePreviewError = useCallback(
    (error: { message: string }) => {
      reportPreviewError(error);
    },
    [reportPreviewError],
  );

  useEffect(() => {
    if (isLoading || !pendingPromptRef.current) return;
    const prompt = pendingPromptRef.current;
    pendingPromptRef.current = null;
    const timer = window.setTimeout(() => {
      void handleSendMessage(prompt, undefined, false);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [isLoading, handleSendMessage]);

  /**
   * Automatically executes an approved plan by switching to Agent mode
   * and providing the plan content in the request.
   */
  const handleExecutePlan = useCallback(
    (planContent: string) => {
      setChatMode("agent");
      void handleSendMessage(
        "Build the application according to the approved plan.",
        undefined,
        false,
        "agent",
        planContent,
      );
    },
    [handleSendMessage, setChatMode],
  );

  const handleViewVersion = useCallback(
    async (versionNumber: number) => {
      const currentV = project?.currentVersion ?? 0;

      if (
        versionNumber === null ||
        versionNumber === undefined ||
        typeof versionNumber !== "number" ||
        Number.isNaN(versionNumber) ||
        !Number.isFinite(versionNumber) ||
        versionNumber < 0 ||
        !Number.isInteger(versionNumber)
      ) {
        console.warn(
          `[handleViewVersion] invalid versionNumber input — falling back to current. raw=${JSON.stringify(
            versionNumber as unknown,
          )} type=${typeof versionNumber} projectId=${projectId}`,
        );
        setViewingVersion(null);
        setFiles(currentFilesRef.current);
        setDiffState(null);
        return;
      }

      if (versionNumber > currentV) {
        console.warn(
          `[handleViewVersion] versionNumber=${versionNumber} exceeds currentVersion=${currentV} — clamping to current. projectId=${projectId}`,
        );
        setViewingVersion(null);
        setFiles(currentFilesRef.current);
        setDiffState(null);
        return;
      }

      if (versionNumber === currentV) {
        setViewingVersion(null);
        setFiles(currentFilesRef.current);
        setDiffState(null);
        return;
      }

      try {
        const client = createApiClient(getToken);
        const response = await client.versions.get(projectId, versionNumber);
        setFiles(FilesToRecord(response.files));
        setViewingVersion(versionNumber);
        setDiffState(null);
      } catch (err) {
        const serialized = serializeError(err);
        console.error(
          `[LoadVersion] projectId=${projectId} versionNumber=${versionNumber} message=${JSON.stringify(
            serialized.message,
          )} name=${JSON.stringify(serialized.name || "")}`,
        );
        if (serialized.stack)
          console.error(`[LoadVersion] stack:\n${serialized.stack}`);
        setViewingVersion(null);
        setFiles(currentFilesRef.current);
        setDiffState(null);
        toast.error(`Failed to load version: ${serialized.message}`);
      }
    },
    [getToken, projectId, project?.currentVersion, setDiffState, setViewingVersion],
  );

  /**
   * Compare two versions by fetching the diff from the API
   * and showing the diff viewer in the history panel.
   */
  const handleCompareVersions = useCallback(
    async (from: number, to: number) => {
      const currentV = project?.currentVersion ?? 0;

      const isInvalid = (v: unknown) =>
        v === null ||
        v === undefined ||
        typeof v !== "number" ||
        Number.isNaN(v) ||
        !Number.isFinite(v) ||
        v < 0 ||
        !Number.isInteger(v);

      if (isInvalid(from) || isInvalid(to) || from === to) {
        console.warn(
          `[handleCompareVersions] invalid inputs — aborting. from=${JSON.stringify(
            from as unknown,
          )} to=${JSON.stringify(to as unknown)} projectId=${projectId}`,
        );
        setDiffState(null);
        return;
      }

      const clamp = (v: number) => Math.min(v, currentV);
      const safeFrom = clamp(from);
      const safeTo = clamp(to);
      if (safeFrom !== from || safeTo !== to) {
        console.warn(
          `[handleCompareVersions] clamped out-of-range versions: from=${from}->${safeFrom} to=${to}->${safeTo} currentV=${currentV} projectId=${projectId}`,
        );
      }

      try {
        const client = createApiClient(getToken);
        const response = await client.versions.diff(
          projectId,
          safeFrom,
          safeTo,
        );
        setDiffState(response);
      } catch (err) {
        const serialized = serializeError(err);
        console.error(
          `[ComputeDiff] projectId=${projectId} from=${from} to=${to} message=${JSON.stringify(
            serialized.message,
          )} name=${JSON.stringify(serialized.name || "")}`,
        );
        if (serialized.stack)
          console.error(`[ComputeDiff] stack:\n${serialized.stack}`);
        toast.error(`Failed to compute diff: ${serialized.message}`);
      }
    },
    [getToken, projectId, project?.currentVersion, setDiffState],
  );

  const handleRestoreVersion = useCallback(
    async (versionNumber: number) => {
      const currentV = project?.currentVersion ?? 0;

      if (
        versionNumber === null ||
        versionNumber === undefined ||
        typeof versionNumber !== "number" ||
        Number.isNaN(versionNumber) ||
        !Number.isFinite(versionNumber) ||
        versionNumber < 0 ||
        !Number.isInteger(versionNumber)
      ) {
        console.warn(
          `[handleRestoreVersion] invalid versionNumber input — aborting. raw=${JSON.stringify(
            versionNumber as unknown,
          )} type=${typeof versionNumber} projectId=${projectId}`,
        );
        toast.error("Cannot restore: invalid version");
        return;
      }

      if (versionNumber > currentV) {
        console.warn(
          `[handleRestoreVersion] versionNumber=${versionNumber} exceeds currentVersion=${currentV} — aborting. projectId=${projectId}`,
        );
        toast.error("Cannot restore: version does not exist");
        return;
      }

      if (versionNumber === currentV) {
        console.warn(
          `[handleRestoreVersion] refusing to restore current version ${currentV}. projectId=${projectId}`,
        );
        return;
      }

      try {
        const client = createApiClient(getToken);
        const response = await client.versions.restore(
          projectId,
          versionNumber,
        );

        // Update files to the restored version
        const restoredFiles = FilesToRecord(response.files);
        setFiles(restoredFiles);
        currentFilesRef.current = restoredFiles;
        syncSavedSnapshot(restoredFiles);

        // Update project metadata
        setProject((prev) =>
          prev
            ? {
                ...prev,
                currentVersion: response.version.versionNumber,
                updatedAt: new Date().toISOString(),
              }
            : prev,
        );

        // Exit version viewing mode
        setViewingVersion(null);
        setDiffState(null);

        // Add a system message to the chat so the user sees the restore event
        const systemMessage: ChatMessage = {
          id: `msg-${Date.now()}-system`,
          role: "system",
          content: `Restored to version ${versionNumber}`,
          timestamp: new Date().toISOString(),
        };
        dispatch(appendChatMessage(systemMessage));

        // Refresh version timeline
        await refreshVersion();

        toast.success(`Restore to v${versionNumber}`);
      } catch (err) {
        const serialized = serializeError(err);
        console.error(
          `[RestoreVersion] projectId=${projectId} versionNumber=${versionNumber} message=${JSON.stringify(
            serialized.message,
          )} name=${JSON.stringify(serialized.name || "")}`,
        );
        if (serialized.stack)
          console.error(`[RestoreVersion] stack:\n${serialized.stack}`);
        toast.error(`Failed to restore: ${serialized.message}`);
      }
    },
    [
      getToken,
      projectId,
      refreshVersion,
      project?.currentVersion,
      dispatch,
      setDiffState,
      setViewingVersion,
      syncSavedSnapshot,
    ],
  );

  if (isLoading) {
    return <EditorLayoutSkeleton />;
  }

  return (
    <EditorLayout
      projectId={projectId}
      projectName={projectName}
      currentVersion={project?.currentVersion ?? 1}
      files={files}
      userName={user?.firstName || user?.fullName || user?.username || undefined}
      messages={messages}
      isStreaming={isStreaming}
      selectedModelId={currentModelId}
      activeFile={activeFile}
      onActiveFileChange={handleActiveFileChange}
      viewingVersion={viewingVersion}
      pausedTask={pausedTask}
      onResumeTask={handleResumeTask}
      previewPanel={<PreviewPanel files={files} onError={handlePreviewError} />}
      codeEditorPanel={
        <CodeEditorPanel
          files={files}
          activeFile={activeFile}
          targetRange={activeFileRange}
          onActiveFileChange={handleActiveFileChange}
          onFileContentChange={(path, content) => {
            setFiles((prev) => {
              const updated = { ...prev, [path]: content };
              currentFilesRef.current = updated;
              handleFilesChange(updated);
              return updated;
            });
          }}
        />
      }
      historyPanel={
        <div className="flex h-full bg-background">
          {/* Version Timeline - left side of history panel */}
          <div
            className={cn(
              "h-full border-r border-border",
              diffState ? "w-70 shrink-0" : "w-full",
            )}
          >
            <VersionTimeline
              versions={versions}
              currentVersion={project?.currentVersion ?? 0}
              viewingVersion={viewingVersion}
              onViewVersion={handleViewVersion}
              onRestoreVersion={handleRestoreVersion}
              onCompareVersions={handleCompareVersions}
              isLoading={isLoadingVersions}
            />
          </div>
          {/* Diff Viewer - right side when comparing */}
          {diffState && (
            <div className="flex-1">
              <VersionDiff
                from={diffState.from}
                to={diffState.to}
                changes={diffState.changes}
                onClose={() => setDiffState(null)}
              />
            </div>
          )}
        </div>
      }
      onSendMessage={handleSendMessage}
      onStop={handleStopGeneration}
      onRetryMessage={handleRetryMessage}
      onUpgradePlan={handleUpgradePlan}
      onSummarizeAndContinue={handleSummarizeAndContinue}
      onFileChange={handleFilesChange}
      onEffortChange={handleEffortChange}
      onModelChange={(modelId) => {
        if (modelId === "limestone") {
          // Effort will be set separately via the model selector
          handleModelChange(modelId);
        } else {
          handleModelChange(modelId);
        }
      }}
      onRename={handleRename}
      onDelete={handleDelete}
      onBackToCurrent={handleBackToCurrent}
      onModeChange={setChatMode}
      onExecutePlan={handleExecutePlan}
      onSubmitFeedback={handleSubmitFeedback}
      loadAskUserSet={loadAskUserSet}
      onAskUserSubmit={handleAskUserSubmit}
    />
  );
};

export default EditorPage;

export function EditorLayoutSkeleton() {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Header skeleton*/}
      <div className="flex h-12 shrink-0 items-center border-b border-border px-3">
        <div className="flex items-center gap-3">
          <Skeleton className="size-7 rounded-full" />
          <div className="flex flex-col gap-1">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-44 hidden md:block" />
          </div>
        </div>
        <div className="mx-auto">
          <Skeleton className="h-8 w-48 rounded-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-16 rounded-md hidden sm:block" />
          <Skeleton className="size-7 rounded-full" />
        </div>
      </div>

      {/* Panel body skeleton -- desktop*/}
      <div className="hidden md:flex flex-1 overflow-hidden">
        <div className="flex w-[30%] shrink-0 flex-col border-r border-border">
          <div className="flex-1 space-y-4 p-4">
            <Skeleton className="h-16 ml-auto rounded-2xl w-3/4" />
            <Skeleton className="h-8 w-3/4 rounded-2xl" />
            <Skeleton className="h-8 w-2/3 ml-auto rounded-2xl" />
          </div>
          <div className=" border-t border-border p-3">
            <Skeleton className="h-12 rounded-xl" />
          </div>
        </div>
        <div className="flex flex-1 flex-col">
          <div className="flex-1 p-4">
            <Skeleton className="h-full w-full rounded-lg" />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col md:hidden p-4">
        <Skeleton className="h-full w-full rounded-lg" />
      </div>
    </div>
  );
}
