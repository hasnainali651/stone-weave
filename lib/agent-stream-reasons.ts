import type { StreamEndReason } from "../types/agent-events";

/** Visual family that drives the end-of-stream card's tone (colors + emphasis). */
export type StreamEndTone = "neutral" | "warning" | "danger" | "billing" | "blocked";

/** Icon key resolved to a component by the StreamEndCard. */
export type StreamEndIcon =
  | "info"
  | "billing"
  | "busy"
  | "context"
  | "cut"
  | "tool"
  | "steps"
  | "safety"
  | "provider"
  | "server"
  | "timeout"
  | "network"
  | "alert";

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
  /** Tone family for the dedicated end-of-stream card. */
  tone: StreamEndTone;
  /** Icon key for the dedicated end-of-stream card. */
  icon: StreamEndIcon;
  /** One-line, jargon-free explanation of what happened. */
  description: string;
  /** Short guidance on what the user can do next. */
  hint?: string;
}

export const STREAM_END_REASON_MAP: Record<StreamEndReason, StreamEndReasonMeta> = {
  completed: {
    reason: "completed",
    label: "",
    traceStatus: undefined,
    retryableDefault: false,
    uiPattern: "none",
    tone: "neutral",
    icon: "info",
    description: "",
  },
  input_required: {
    reason: "input_required",
    label: "",
    traceStatus: undefined,
    retryableDefault: false,
    uiPattern: "none",
    tone: "neutral",
    icon: "info",
    description: "",
  },
  user_stopped: {
    reason: "user_stopped",
    label: "Stopped",
    traceStatus: undefined,
    retryableDefault: true,
    actionLabel: "Resume",
    uiPattern: "retry",
    tone: "neutral",
    icon: "info",
    description: "You stopped this response.",
    hint: "Resume to continue where it left off.",
  },
  superseded: {
    reason: "superseded",
    label: "",
    traceStatus: undefined,
    retryableDefault: false,
    uiPattern: "none",
    tone: "neutral",
    icon: "info",
    description: "",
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
    tone: "billing",
    icon: "billing",
    description: "You have used your available credit balance for this billing period.",
    hint: "Upgrade your plan to keep building.",
  },
  rate_limited: {
    reason: "rate_limited",
    label: "Model provider is busy",
    traceStatus: "error",
    retryableDefault: true,
    autoRetry: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "warning",
    icon: "busy",
    description: "The model provider is handling too many requests right now.",
    hint: "This retries automatically in a few seconds.",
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
    tone: "warning",
    icon: "context",
    description:
      "This chat no longer fits in the model's context window, so the request was rejected.",
    hint: "Summarize and continue to free up context, or start a new chat.",
  },
  max_output_tokens: {
    reason: "max_output_tokens",
    label: "Response was cut off",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "warning",
    icon: "cut",
    description: "The model reached its maximum output length before finishing.",
    hint: "Summarize and continue to get the rest of the answer.",
  },
  tool_error: {
    reason: "tool_error",
    label: "Failed to run the tool",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "stack-trace",
    tone: "danger",
    icon: "tool",
    description: "A tool the agent ran did not finish successfully.",
    hint: "Retry, or rephrase the request.",
  },
  tool_use_limit: {
    reason: "tool_use_limit",
    label: "Reached the step limit",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "warning",
    icon: "steps",
    description: "The agent used every step it had for this turn without finishing.",
    hint: "Retry to let it continue from where it stopped.",
  },
  content_filter: {
    reason: "content_filter",
    label: "Response blocked by safety settings",
    traceStatus: "error",
    retryableDefault: false,
    uiPattern: "none",
    tone: "blocked",
    icon: "safety",
    description: "The model provider declined to answer this request.",
    hint: "Rephrase the request and try again.",
  },
  api_error: {
    reason: "api_error",
    label: "Something went wrong with the model provider",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "danger",
    icon: "provider",
    description: "The model provider could not complete the response.",
    hint: "Retry. If it keeps failing, try a different model.",
  },
  server_error: {
    reason: "server_error",
    label: "Something went wrong on our end",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "danger",
    icon: "server",
    description: "A StoneWeave server error interrupted this response.",
    hint: "Retry in a moment.",
  },
  timeout: {
    reason: "timeout",
    label: "This was taking too long and was stopped",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "warning",
    icon: "timeout",
    description: "This turn exceeded the time limit for a single response.",
    hint: "Retry, or break the task into smaller steps.",
  },
  connection_lost: {
    reason: "connection_lost",
    label: "Lost connection",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "warning",
    icon: "network",
    description: "The stream ended before the response finished.",
    hint: "Check your connection and retry.",
  },
  unknown: {
    reason: "unknown",
    label: "Something interrupted this response",
    traceStatus: "error",
    retryableDefault: true,
    actionLabel: "Retry",
    uiPattern: "retry",
    tone: "danger",
    icon: "alert",
    description: "An unexpected error ended this turn.",
    hint: "Retry to continue.",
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
