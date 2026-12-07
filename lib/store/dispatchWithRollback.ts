import { AppDispatch } from "./index";
import { UnknownAction } from "@reduxjs/toolkit";
import { showFriendlyError } from "./slices/uiErrorSlice";

export interface OptimisticConfig<TResult> {
  friendlyTitle: string;
  friendlyFailureMessage: string;
  prepareOptimistic: (transactionId: string) => UnknownAction;
  commitAction: (transactionId: string, result: TResult) => UnknownAction;
  rollbackAction: (transactionId: string, error: unknown) => UnknownAction;
  asyncOperation: () => Promise<TResult>;
}

/**
 * Executes an optimistic mutation with transaction-isolated rollback
 * and natural-language error presentation on failure.
 */
export async function executeOptimisticMutation<TResult>(
  dispatch: AppDispatch,
  config: OptimisticConfig<TResult>,
): Promise<TResult> {
  const transactionId = crypto.randomUUID();

  // 1. Dispatch optimistic change immediately (instant UI feedback)
  dispatch(config.prepareOptimistic(transactionId));

  try {
    // 2. Perform the async API request
    const result = await config.asyncOperation();

    // 3. Commit successful operation
    dispatch(config.commitAction(transactionId, result));
    return result;
  } catch (error) {
    // 4. Rollback state to the snapshot taken before the mutation
    dispatch(config.rollbackAction(transactionId, error));

    const technicalMessage =
      error instanceof Error ? error.message : String(error);

    // 5. Present friendly natural-language explanation to the user
    dispatch(
      showFriendlyError({
        title: config.friendlyTitle,
        friendlyMessage: config.friendlyFailureMessage,
        technicalDetails: technicalMessage,
        severity: "error",
      }),
    );

    throw error;
  }
}
