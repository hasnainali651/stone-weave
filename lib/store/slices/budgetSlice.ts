import {
  createSlice,
  createAsyncThunk,
  createSelector,
  PayloadAction,
} from "@reduxjs/toolkit";
import { createApiClient } from "@/lib/api-client";
import { normalizePlanId, type PlanId } from "@/lib/plans";
import { showFriendlyError } from "./uiErrorSlice";

export interface BudgetData {
  plan: PlanId;
  balanceUsd: number;
  balanceMicroUsd?: number;
  monthlyBudgetUsd: number;
  percentRemaining: number;
  periodStart: string;
  periodEnd: string;
  planExpiresAt: string | null;
  pendingPlan?: PlanId | null;
}

export interface BudgetState {
  data: BudgetData | null;
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastUpdated: number | null;
}

const initialState: BudgetState = {
  data: null,
  status: "idle",
  error: null,
  lastUpdated: null,
};

export const fetchBudgetThunk = createAsyncThunk(
  "budget/fetchBudget",
  async (
    getToken: () => Promise<string | null>,
    { dispatch, rejectWithValue },
  ) => {
    try {
      const client = createApiClient(getToken);
      const res = await client.budget.get();
      return res;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      dispatch(
        showFriendlyError({
          title: "Budget unavailable",
          friendlyMessage:
            "We could not verify your current AI budget. You can continue working, and we will retry in the background.",
          technicalDetails: message,
          severity: "info",
        }),
      );
      return rejectWithValue(message);
    }
  },
);

export const budgetSlice = createSlice({
  name: "budget",
  initialState,
  reducers: {
    setBudget(state, action: PayloadAction<BudgetData>) {
      state.data = action.payload;
      state.status = "succeeded";
      state.lastUpdated = Date.now();
    },
    setBudgetStatus(
      state,
      action: PayloadAction<"idle" | "loading" | "succeeded" | "failed">,
    ) {
      state.status = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBudgetThunk.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchBudgetThunk.fulfilled, (state, action) => {
        state.data = action.payload;
        state.status = "succeeded";
        state.lastUpdated = Date.now();
      })
      .addCase(fetchBudgetThunk.rejected, (state, action) => {
        state.status = "failed";
        state.error = (action.payload as string) || "Failed to load budget";
      });
  },
});

export const { setBudget, setBudgetStatus } = budgetSlice.actions;

export const budgetReducer = budgetSlice.reducer;

// --- Selectors ---

const selectBudgetDomain = (state: { budget: BudgetState }) => state.budget;

export const selectBudgetData = createSelector(
  [selectBudgetDomain],
  (domain) => domain.data,
);

export const selectBudgetPlan = createSelector(
  [selectBudgetData],
  (data): PlanId => normalizePlanId(data?.plan),
);

export const selectBudgetBalanceUsd = createSelector(
  [selectBudgetData],
  (data) => data?.balanceUsd ?? 0,
);

export const selectBudgetMonthlyBudgetUsd = createSelector(
  [selectBudgetData],
  (data) => data?.monthlyBudgetUsd ?? 0,
);

export const selectBudgetPercentRemaining = createSelector(
  [selectBudgetData],
  (data) => data?.percentRemaining ?? 0,
);

export const selectBudgetPeriodEnd = createSelector(
  [selectBudgetData],
  (data) => data?.periodEnd,
);

export const selectIsBudgetExhausted = createSelector(
  [selectBudgetData],
  (data): boolean => data !== null && data.balanceUsd <= 0,
);
export const selectBudgetSyncStatus = createSelector(
  [selectBudgetDomain],
  (domain) => domain.status,
);
