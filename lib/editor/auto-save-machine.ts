/**
 * Explicit finite state machine for debounced + max-wait manual code auto-save.
 */

export type AutoSaveStatus = "idle" | "dirty_waiting" | "saving" | "error";

export interface AutoSaveState {
  status: AutoSaveStatus;
  lastSavedFiles: Record<string, string>;
  pendingFiles: Record<string, string> | null;
  error: string | null;
}

export type AutoSaveEvent =
  | { type: "SNAPSHOT_SYNCED"; files: Record<string, string> }
  | { type: "FILES_EDITED"; files: Record<string, string>; isReadOnly: boolean }
  | { type: "SAVE_STARTED" }
  | { type: "SAVE_SKIPPED_NO_CHANGES" }
  | { type: "SAVE_SUCCEEDED"; files: Record<string, string> }
  | { type: "SAVE_FAILED"; error: string };

export const INITIAL_AUTO_SAVE_STATE: AutoSaveState = {
  status: "idle",
  lastSavedFiles: {},
  pendingFiles: null,
  error: null,
};

export function filesRecordsDiffer(
  a: Record<string, string>,
  b: Record<string, string>,
): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return true;
  for (const key of aKeys) {
    if (a[key] !== b[key]) return true;
  }
  return false;
}

export function transitionAutoSave(
  state: AutoSaveState,
  event: AutoSaveEvent,
): AutoSaveState {
  switch (event.type) {
    case "SNAPSHOT_SYNCED":
      return {
        status: "idle",
        lastSavedFiles: { ...event.files },
        pendingFiles: null,
        error: null,
      };

    case "FILES_EDITED":
      if (event.isReadOnly) return state;
      return {
        ...state,
        status: "dirty_waiting",
        pendingFiles: event.files,
        error: null,
      };

    case "SAVE_STARTED":
      if (!state.pendingFiles) return state;
      return {
        ...state,
        status: "saving",
        error: null,
      };

    case "SAVE_SKIPPED_NO_CHANGES":
      return {
        ...state,
        status: "idle",
        pendingFiles: null,
        error: null,
      };

    case "SAVE_SUCCEEDED":
      return {
        status: "idle",
        lastSavedFiles: { ...event.files },
        pendingFiles: null,
        error: null,
      };

    case "SAVE_FAILED":
      return {
        ...state,
        status: "error",
        error: event.error,
      };
  }
}
