import { createSlice, PayloadAction, createSelector } from "@reduxjs/toolkit";
import { ChatMode } from "@/types/chat";
import { DEFAULT_MODEL_ID, LimestoneEffort } from "@/lib/models";

export type EditorTabValue = "preview" | "code" | "history";
export type DeviceMode = "desktop" | "tablet" | "phone";

export interface VersionDiffState {
  from: number;
  to: number;
  changes: Array<{
    path: string;
    type: "added" | "removed" | "modified";
    oldContent: string | null;
    newContent: string | null;
  }>;
}

export interface EditorState {
  activeProjectId: string | null;
  activeFile: string;
  activeTab: EditorTabValue;
  deviceMode: DeviceMode;
  mobilePanel: "chat" | "content";
  isChatOpen: boolean;
  chatWidthPercent: number;
  viewingVersion: number | null;
  diffState: VersionDiffState | null;
  /**
   * `null` when not rate-limited; otherwise the epoch-ms timestamp when the
   * rate-limit expires. The boolean `isRateLimited` is derived by selectors.
   */
  rateLimitUntil: number | null;
  chatMode: ChatMode;
  selectedModelId: string;
  selectedEffort: LimestoneEffort | null;
}

const initialState: EditorState = {
  activeProjectId: null,
  activeFile: "",
  activeTab: "preview",
  deviceMode: "desktop",
  mobilePanel: "chat",
  isChatOpen: true,
  chatWidthPercent: 30,
  viewingVersion: null,
  diffState: null,
  rateLimitUntil: null,
  chatMode: "agent",
  selectedModelId: DEFAULT_MODEL_ID,
  selectedEffort: null,
};

export const editorSlice = createSlice({
  name: "editor",
  initialState,
  reducers: {
    setActiveProjectId(state, action: PayloadAction<string | null>) {
      state.activeProjectId = action.payload;
    },
    setActiveFile(state, action: PayloadAction<string>) {
      state.activeFile = action.payload;
    },
    setActiveTab(state, action: PayloadAction<EditorTabValue>) {
      state.activeTab = action.payload;
    },
    setDeviceMode(state, action: PayloadAction<DeviceMode>) {
      state.deviceMode = action.payload;
    },
    setMobilePanel(state, action: PayloadAction<"chat" | "content">) {
      state.mobilePanel = action.payload;
    },
    setIsChatOpen(state, action: PayloadAction<boolean>) {
      state.isChatOpen = action.payload;
    },
    toggleChat(state) {
      state.isChatOpen = !state.isChatOpen;
    },
    setChatWidthPercent(state, action: PayloadAction<number>) {
      state.chatWidthPercent = action.payload;
    },
    setViewingVersion(state, action: PayloadAction<number | null>) {
      state.viewingVersion = action.payload;
    },
    setDiffState(state, action: PayloadAction<VersionDiffState | null>) {
      state.diffState = action.payload;
    },
    setRateLimited(
      state,
      action: PayloadAction<{ isLimited: boolean; retryAfter?: number }>,
    ) {
      if (action.payload.isLimited) {
        const seconds = action.payload.retryAfter ?? 60;
        state.rateLimitUntil = Date.now() + seconds * 1000;
      } else {
        state.rateLimitUntil = null;
      }
    },
    setChatMode(state, action: PayloadAction<ChatMode>) {
      state.chatMode = action.payload;
    },
    setSelectedModelId(state, action: PayloadAction<string>) {
      state.selectedModelId = action.payload;
    },
    setSelectedEffort(state, action: PayloadAction<LimestoneEffort | null>) {
      state.selectedEffort = action.payload;
    },
  },
});

export const {
  setActiveProjectId,
  setActiveFile,
  setActiveTab,
  setDeviceMode,
  setMobilePanel,
  setIsChatOpen,
  toggleChat,
  setChatWidthPercent,
  setViewingVersion,
  setDiffState,
  setRateLimited,
  setChatMode,
  setSelectedModelId,
  setSelectedEffort,
} = editorSlice.actions;

export const editorReducer = editorSlice.reducer;

// --- Selectors ---

const selectEditorDomain = (state: { editor: EditorState }) => state.editor;

export const selectActiveProjectId = createSelector(
  [selectEditorDomain],
  (e) => e.activeProjectId,
);

export const selectActiveFile = createSelector(
  [selectEditorDomain],
  (e) => e.activeFile,
);

export const selectActiveTab = createSelector(
  [selectEditorDomain],
  (e) => e.activeTab,
);

export const selectDeviceMode = createSelector(
  [selectEditorDomain],
  (e) => e.deviceMode,
);

export const selectMobilePanel = createSelector(
  [selectEditorDomain],
  (e) => e.mobilePanel,
);

export const selectIsChatOpen = createSelector(
  [selectEditorDomain],
  (e) => e.isChatOpen,
);

export const selectChatWidthPercent = createSelector(
  [selectEditorDomain],
  (e) => e.chatWidthPercent,
);

export const selectViewingVersion = createSelector(
  [selectEditorDomain],
  (e) => e.viewingVersion,
);

export const selectDiffState = createSelector(
  [selectEditorDomain],
  (e) => e.diffState,
);

/** Derived from `rateLimitUntil` — true when the timestamp is in the future. */
export const selectIsRateLimited = createSelector(
  [selectEditorDomain],
  (e) => e.rateLimitUntil !== null && e.rateLimitUntil > Date.now(),
);

/** Seconds remaining until the rate-limit expires, or 0. */
export const selectRateLimitSeconds = createSelector(
  [selectEditorDomain],
  (e) =>
    e.rateLimitUntil !== null
      ? Math.max(0, Math.ceil((e.rateLimitUntil - Date.now()) / 1000))
      : 0,
);

export const selectChatMode = createSelector(
  [selectEditorDomain],
  (e) => e.chatMode,
);

export const selectSelectedModelId = createSelector(
  [selectEditorDomain],
  (e) => e.selectedModelId,
);

export const selectSelectedEffort = createSelector(
  [selectEditorDomain],
  (e) => e.selectedEffort,
);
