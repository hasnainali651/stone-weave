/**
 * types/agent-events.ts
 *
 * Shared normalized Agent/Plan streaming event protocol.
 * Mirrors worker/src/ai/events.ts exactly.
 */

export type Phase = "thinking" | "tool_use" | "text";

import type { AskUserSetState } from "./ask-user";


export type StreamEndReason =
  | "completed"
  | "input_required"
  | "user_stopped"
  | "superseded"
  | "budget_exhausted"
  | "rate_limited"
  | "context_length_exceeded"
  | "max_output_tokens"
  | "tool_error"
  | "tool_use_limit"
  | "content_filter"
  | "api_error"
  | "server_error"
  | "timeout"
  | "connection_lost"
  | "unknown";

export interface PausedTaskInfo {
  taskId: string;
  message: string;
  totalCostSoFar?: number;
}

export type AgentEvent =
  | { type: "phase_start"; phase: Phase; tool?: string }
  | { type: "phase_delta"; phase: Phase; text: string }
  | { type: "phase_end"; phase: Phase }
  | { type: "ask_user"; setId: string; status: AskUserSetState }
  | {
      type: "done";
      reason: StreamEndReason;
      message?: string;
      retryable: boolean;
      pausedTask?: PausedTaskInfo;
    };
