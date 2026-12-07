/**
 * Explicit per-run lifecycle and rate-limit retry helpers for chat streaming turns.
 *
 * Models the editor's streaming turn as a typed state machine:
 *
 *   idle
 *     -> SEND_MESSAGE -> streaming
 *
 *   streaming
 *     -> STREAM_DONE("completed") -> idle
 *     -> RATE_LIMITED (retryable)  -> auto_retrying
 *     -> RATE_LIMITED (!retryable) -> idle
 *     -> BUDGET_EXHAUSTED          -> idle
 *     -> USER_STOPPED              -> idle
 *     -> SUPERSEDED                -> idle
 *     -> TASK_PAUSED               -> idle
 *     -> CONNECTION_LOST           -> idle
 *
 *   auto_retrying
 *     -> RETRY_TICK                -> streaming
 *     -> USER_STOPPED              -> idle
 */

export type ClientRunState = "active" | "stopping" | "superseded";

/** High-level turn phase the editor page can be in. */
export type EditorTurnPhase =
  | "idle"
  | "streaming"
  | "auto_retrying";

export const MAX_RATE_LIMIT_RETRIES = 2;

export function nextRateLimitRetryDelayMs(retryAttempt: number): number {
  return 2000 * (retryAttempt + 1);
}

export function canAutoRetryRateLimit(params: {
  retryable: boolean;
  retryAttempt: number;
  runState: ClientRunState | undefined;
}): boolean {
  return (
    params.retryable &&
    params.retryAttempt < MAX_RATE_LIMIT_RETRIES &&
    params.runState === "active"
  );
}
