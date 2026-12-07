"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AutoSaveState,
  filesRecordsDiffer,
  INITIAL_AUTO_SAVE_STATE,
  transitionAutoSave,
} from "@/lib/editor/auto-save-machine";

export interface UseAutoSaveOptions {
  projectId: string;
  isReadOnly: boolean;
  onSaveFiles: (files: Record<string, string>) => Promise<boolean>;
  debounceMs?: number;
  maxWaitMs?: number;
}

export function useAutoSave({
  projectId,
  isReadOnly,
  onSaveFiles,
  debounceMs = 3000,
  maxWaitMs = 30000,
}: UseAutoSaveOptions) {
  const [state, setState] = useState<AutoSaveState>(INITIAL_AUTO_SAVE_STATE);
  const stateRef = useRef<AutoSaveState>(INITIAL_AUTO_SAVE_STATE);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (maxWaitTimerRef.current) {
      clearTimeout(maxWaitTimerRef.current);
      maxWaitTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const syncSavedSnapshot = useCallback(
    (files: Record<string, string>) => {
      clearTimers();
      const next = transitionAutoSave(stateRef.current, {
        type: "SNAPSHOT_SYNCED",
        files,
      });
      stateRef.current = next;
      setState(next);
    },
    [clearTimers],
  );

  const flushSave = useCallback(async () => {
    clearTimers();
    const current = stateRef.current;
    if (!projectId || !current.pendingFiles) return;

    if (!filesRecordsDiffer(current.pendingFiles, current.lastSavedFiles)) {
      const next = transitionAutoSave(current, { type: "SAVE_SKIPPED_NO_CHANGES" });
      stateRef.current = next;
      setState(next);
      return;
    }

    const filesToSave = current.pendingFiles;
    const savingState = transitionAutoSave(current, { type: "SAVE_STARTED" });
    stateRef.current = savingState;
    setState(savingState);

    try {
      const saved = await onSaveFiles(filesToSave);
      if (saved) {
        const next = transitionAutoSave(stateRef.current, {
          type: "SAVE_SUCCEEDED",
          files: filesToSave,
        });
        stateRef.current = next;
        setState(next);
      } else {
        const next = transitionAutoSave(stateRef.current, {
          type: "SAVE_SKIPPED_NO_CHANGES",
        });
        stateRef.current = next;
        setState(next);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const next = transitionAutoSave(stateRef.current, {
        type: "SAVE_FAILED",
        error: message,
      });
      stateRef.current = next;
      setState(next);
    }
  }, [clearTimers, onSaveFiles, projectId]);

  const scheduleAutoSave = useCallback(
    (newFiles: Record<string, string>) => {
      if (isReadOnly) return;

      const next = transitionAutoSave(stateRef.current, {
        type: "FILES_EDITED",
        files: newFiles,
        isReadOnly,
      });
      stateRef.current = next;
      setState(next);

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (!maxWaitTimerRef.current) {
        maxWaitTimerRef.current = setTimeout(() => {
          void flushSave();
        }, maxWaitMs);
      }
      debounceTimerRef.current = setTimeout(() => {
        void flushSave();
      }, debounceMs);
    },
    [debounceMs, flushSave, isReadOnly, maxWaitMs],
  );

  return {
    autoSaveStatus: state.status,
    syncSavedSnapshot,
    scheduleAutoSave,
    flushSave,
  };
}
