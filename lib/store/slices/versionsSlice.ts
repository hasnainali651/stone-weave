import { createSlice, PayloadAction, createSelector } from "@reduxjs/toolkit";
import { VersionMeta } from "@/types/project";

export type VersionsSyncStatus = "idle" | "loading" | "succeeded" | "failed";

export interface VersionsState {
  versions: VersionMeta[];
  status: VersionsSyncStatus;
  error: string | null;
}

const initialState: VersionsState = {
  versions: [],
  status: "idle",
  error: null,
};

export const versionsSlice = createSlice({
  name: "versions",
  initialState,
  reducers: {
    setVersions(state, action: PayloadAction<VersionMeta[]>) {
      state.versions = action.payload;
      state.status = "succeeded";
      state.error = null;
    },
    setIsLoadingVersions(state, action: PayloadAction<boolean>) {
      state.status = action.payload ? "loading" : "idle";
    },
    setVersionsError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
      state.status = action.payload ? "failed" : "idle";
    },
  },
});

export const { setVersions, setIsLoadingVersions, setVersionsError } =
  versionsSlice.actions;

export const versionsReducer = versionsSlice.reducer;

// --- Selectors ---

const selectVersionsDomain = (state: { versions: VersionsState }) =>
  state.versions;

export const selectVersionsList = createSelector(
  [selectVersionsDomain],
  (v) => v.versions,
);

export const selectVersionsStatus = createSelector(
  [selectVersionsDomain],
  (v) => v.status,
);

/** Backward-compatible boolean — derived from `status`. */
export const selectIsLoadingVersions = createSelector(
  [selectVersionsDomain],
  (v) => v.status === "loading",
);
