import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface FriendlyError {
  id: string;
  title: string;
  friendlyMessage: string;
  technicalDetails?: string;
  actionLabel?: string;
  severity?: "error" | "warning" | "info";
  timestamp: number;
}

export interface UiErrorState {
  errors: FriendlyError[];
}

const initialState: UiErrorState = {
  errors: [],
};

export const uiErrorSlice = createSlice({
  name: "uiError",
  initialState,
  reducers: {
    showFriendlyError: {
      reducer(state, action: PayloadAction<FriendlyError>) {
        // Prevent duplicate error cards for the exact same message
        const isDuplicate = state.errors.some(
          (e) => e.friendlyMessage === action.payload.friendlyMessage,
        );
        if (!isDuplicate) {
          state.errors.unshift(action.payload);
        }
      },
      prepare(payload: {
        title: string;
        friendlyMessage: string;
        technicalDetails?: string;
        actionLabel?: string;
        severity?: "error" | "warning" | "info";
      }) {
        return {
          payload: {
            ...payload,
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            severity: payload.severity ?? "error",
          },
        };
      },
    },
    dismissFriendlyError(state, action: PayloadAction<string>) {
      state.errors = state.errors.filter((e) => e.id !== action.payload);
    },
    clearAllFriendlyErrors(state) {
      state.errors = [];
    },
  },
});

export const { showFriendlyError, dismissFriendlyError, clearAllFriendlyErrors } =
  uiErrorSlice.actions;

export const uiErrorReducer = uiErrorSlice.reducer;

export const selectActiveFriendlyErrors = (state: { uiError: UiErrorState }) =>
  state.uiError.errors;
