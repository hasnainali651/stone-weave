import type { StreamEndReason } from "../types/agent-events";

export interface StreamEndReasonMeta {
  reason: StreamEndReason;
  label: string;
  traceStatus: "error" | "running" | undefined;
  retryableDefault: boolean;
  autoRetry?: boolean;
  actionLabel?: string;
  uiPattern: "none" | "confirmation" | "stack-trace" | "retry";
  confirmationTitle?: string;
  confirmationDescription?: string;
  confirmationCtaLabel?: string;
}

export const STREAM_END_REASON_MAP: Record<StreamEndReason, StreamEndReasonMeta> = {
  completed: {
    reason: "completed",
    label: "",
    traceStatus: undefined,
    retryableDefault: false,
    uiPattern: "none",
  },
  user_stopped: {
    reason: "user_stopped",
    label: "Stopped",
    traceStatus: undefined,
    retryableDefault: true,
    actionLabel: "Resume",
    uiPattern: "retry",
  },
  superseded: {
    reason: "superseded",
    label: "",
    traceStatus: undefined,
    retryableDefault: false,
    uiPattern: "none",
  },
  budget_exhausted: {
    reason: "budget_exhausted",
    label: "Plan limit reached",
    traceStatus: "error",
    retryableDefault: false,
    uiPattern: "confirmation",
    confirmationTitle: "Plan limit reached",
    confirmationDescription:
      "You have used your available credit balance for this billing period.",
    confirmationCtaLabel: "Upgrade plan",
  },
  rate_limited: {
    reason: "rate_limited",
    label: "Model provider is busy",
    traceStatus: "error",
    retryableDefault: true,
    autoRetry: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
  context_length_exceeded: {
    reason: "context_length_exceeded",
    label: "Conversation too long for this model",
    traceStatus: "error",
    retryableDefault: false,
    uiPattern: "confirmation",
    confirmationTitle: "Conversation too long for this model",
    confirmationDescription:
      "Summarize earlier messages to free up context and continue this conversation.",
    confirmationCtaLabel: "Summarize and continue",
  },
  max_output_tokens: {
    reason: "max_output_tokens",
    label: "Response was cut off",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
  tool_error: {
    reason: "tool_error",
    label: "Failed to run the tool",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "stack-trace",
  },
  tool_use_limit: {
    reason: "tool_use_limit",
    label: "Reached the step limit",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
  content_filter: {
    reason: "content_filter",
    label: "Response blocked by safety settings",
    traceStatus: "error",
    retryableDefault: false,
    uiPattern: "none",
  },
  api_error: {
    reason: "api_error",
    label: "Something went wrong with the model provider",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
  server_error: {
    reason: "server_error",
    label: "Something went wrong on our end",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
  timeout: {
    reason: "timeout",
    label: "This was taking too long and was stopped",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
  connection_lost: {
    reason: "connection_lost",
    label: "Lost connection",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
  unknown: {
    reason: "unknown",
    label: "Something interrupted this response",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
  },
};

export function getStreamEndReasonMeta(reason: StreamEndReason): StreamEndReasonMeta {
  return STREAM_END_REASON_MAP[reason] ?? STREAM_END_REASON_MAP.unknown;
}

export function formatToolPresentTitle(tool?: string): string {
  const name = tool?.trim();
  if (!name) return "Running tool…";
  return `Running ${name}…`;
}

export function formatToolPastTitle(tool?: string): string {
  const name = tool?.trim();
  if (!name) return "Ran tool";
  return `Ran ${name}`;
}

export function formatElapsedSeconds(startedAt: number, endedAt?: number, now?: number): string {
  const end = endedAt ?? now ?? startedAt;
  const seconds = Math.max(0, Math.round((end - startedAt) / 1000));
  return `${seconds}s`;
}
