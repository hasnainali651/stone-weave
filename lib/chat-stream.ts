import type { AgentEvent, StreamEndReason } from "../types/agent-events";
import type {
  AgentStreamEndState,
  AgentTraceStep,
  ChatTimelinePart,
} from "../types/chat";
import { getStreamEndReasonMeta } from "./agent-stream-reasons";

export interface AgentStreamState {
  content: string;
  reasoning: string;
  reasoningDuration?: number;
  traceSteps: AgentTraceStep[];
  parts?: ChatTimelinePart[];
  completedAt?: string;
  streamEnd?: AgentStreamEndState;
  traceSuperseded?: boolean;
}

export function createInitialAgentStreamState(
  initial?: Partial<AgentStreamState>,
): AgentStreamState {
  return {
    content: initial?.content ?? "",
    reasoning: initial?.reasoning ?? "",
    reasoningDuration: initial?.reasoningDuration,
    traceSteps: initial?.traceSteps ? [...initial.traceSteps] : [],
    parts: initial?.parts ? [...initial.parts] : [],
    completedAt: initial?.completedAt,
    streamEnd: initial?.streamEnd,
    traceSuperseded: initial?.traceSuperseded,
  };
}

/**
 * Guard: validate invariants before returning an `AgentStreamState`.
 * - `streamEnd` and `traceSuperseded` must not both be set unless reason is `superseded`.
 * - If `streamEnd` is set, no step should still be `running`.
 */
function assertValidStreamState(next: AgentStreamState): AgentStreamState {
  if (process.env.NODE_ENV !== "production") {
    if (next.streamEnd && next.traceSuperseded && next.streamEnd.reason !== "superseded") {
      console.warn(
        "[chat-stream] Illegal state: streamEnd.reason is %s but traceSuperseded is true",
        next.streamEnd.reason,
      );
    }
    if (next.streamEnd) {
      const stillRunning = next.traceSteps.filter((s) => s.status === "running");
      if (stillRunning.length > 0) {
        console.warn(
          "[chat-stream] Illegal state: streamEnd set but %d steps still running",
          stillRunning.length,
        );
      }
    }
  }
  return next;
}

function isToolFailureText(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return (
    lower.startsWith("failed running ") ||
    lower.includes("not found in workspace") ||
    lower.startsWith("invalid file path") ||
    lower.startsWith("cannot delete protected") ||
    lower.includes("does not exist") ||
    lower.includes("exceeds 1 mb") ||
    lower.includes("would exceed 50 mb")
  );
}

function closeOpenTimelineParts(parts: ChatTimelinePart[], now: number): void {
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.type === "text" && p.state === "streaming") {
      parts[i] = { ...p, state: "done" };
    } else if (p.type === "thought" && p.state === "streaming") {
      parts[i] = {
        ...p,
        state: "done",
        durationSec:
          p.durationSec ??
          (p.startedAt !== undefined
            ? Math.max(1, Math.round((now - p.startedAt) / 1000))
            : undefined),
      };
    } else if (
      p.type === "tool" &&
      (p.state === "input-streaming" || p.state === "input-available")
    ) {
      parts[i] = {
        ...p,
        state: isToolFailureText(p.text) ? "output-error" : "output-available",
        endedAt: p.endedAt ?? now,
      };
    }
  }
}

function applyTimelinePartEvent(
  currentParts: ChatTimelinePart[] | undefined,
  event: AgentEvent,
  now: number,
  metaLabel?: string,
  metaStatus?: "error" | "running",
): ChatTimelinePart[] {
  const parts = (currentParts ?? []).map((p) => ({ ...p }));

  // The `ask_user` card is its own part, so a reload renders it from the
  // persisted message (design section 9: it replaces a plain text turn).
  if (event.type === "ask_user") {
    closeOpenTimelineParts(parts, now);
    parts.push({
      id: `part-ask-${parts.length}-${now}`,
      type: "ask-user",
      setId: event.setId,
      status: event.status,
    });
    return parts;
  }

  if (event.type === "phase_start") {
    if (event.phase === "text") {
      const last = parts[parts.length - 1];
      if (last && last.type === "text" && last.state === "streaming") {
        return parts;
      }
      closeOpenTimelineParts(parts, now);
      parts.push({
        id: `part-text-${parts.length}-${now}`,
        type: "text",
        text: "",
        state: "streaming",
      });
      return parts;
    }

    if (event.phase === "thinking") {
      closeOpenTimelineParts(parts, now);
      parts.push({
        id: `part-thought-${parts.length}-${now}`,
        type: "thought",
        text: "",
        state: "streaming",
        startedAt: now,
      });
      return parts;
    }

    // phase === "tool_use"
    const last = parts[parts.length - 1];
    if (
      event.tool &&
      last &&
      last.type === "tool" &&
      last.tool === event.tool &&
      (last.state === "input-streaming" || last.state === "input-available")
    ) {
      parts[parts.length - 1] = {
        ...last,
        state: "input-available",
      };
      return parts;
    }

    closeOpenTimelineParts(parts, now);
    const hasPath = Boolean(event.tool && event.tool.includes(" "));
    parts.push({
      id: `part-tool-${parts.length}-${now}`,
      type: "tool",
      tool: event.tool ?? "",
      text: "",
      state: hasPath ? "input-available" : "input-streaming",
      startedAt: now,
    });
    return parts;
  }

  if (event.type === "phase_delta") {
    if (event.phase === "text") {
      const last = parts[parts.length - 1];
      if (last && last.type === "text" && last.state === "streaming") {
        parts[parts.length - 1] = { ...last, text: last.text + event.text };
      } else {
        closeOpenTimelineParts(parts, now);
        parts.push({
          id: `part-text-${parts.length}-${now}`,
          type: "text",
          text: event.text,
          state: "streaming",
        });
      }
      return parts;
    }

    const targetType = event.phase === "thinking" ? "thought" : "tool";
    let targetIdx = -1;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.type === targetType) {
        if (
          (p.type === "thought" && p.state === "streaming") ||
          (p.type === "tool" &&
            (p.state === "input-streaming" || p.state === "input-available"))
        ) {
          targetIdx = i;
          break;
        }
      }
    }

    if (targetIdx === -1) {
      closeOpenTimelineParts(parts, now);
      if (targetType === "thought") {
        parts.push({
          id: `part-thought-${parts.length}-${now}`,
          type: "thought",
          text: event.text,
          state: "streaming",
          startedAt: now,
        });
      } else {
        parts.push({
          id: `part-tool-${parts.length}-${now}`,
          type: "tool",
          tool: "",
          text: event.text,
          state: "input-available",
          startedAt: now,
        });
      }
    } else {
      const existing = parts[targetIdx];
      if (existing.type === "thought") {
        parts[targetIdx] = { ...existing, text: existing.text + event.text };
      } else if (existing.type === "tool") {
        parts[targetIdx] = {
          ...existing,
          text: existing.text + event.text,
          state:
            existing.state === "input-streaming" && existing.tool.includes(" ")
              ? "input-available"
              : existing.state,
        };
      }
    }
    return parts;
  }

  if (event.type === "phase_end") {
    if (event.phase === "text") {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.type === "text" && p.state === "streaming") {
          parts[i] = { ...p, state: "done" };
          break;
        }
      }
      return parts;
    }

    const targetType = event.phase === "thinking" ? "thought" : "tool";
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.type === targetType) {
        if (p.type === "thought" && p.state === "streaming") {
          parts[i] = {
            ...p,
            state: "done",
            durationSec:
              p.startedAt !== undefined
                ? Math.max(1, Math.round((now - p.startedAt) / 1000))
                : undefined,
          };
          break;
        }
        if (
          p.type === "tool" &&
          (p.state === "input-streaming" || p.state === "input-available")
        ) {
          const isErr = isToolFailureText(p.text);
          parts[i] = {
            ...p,
            state: isErr ? "output-error" : "output-available",
            endedAt: now,
            errorMessage: isErr ? p.text.trim() : undefined,
          };
          break;
        }
      }
    }
    return parts;
  }

  // event.type === "done"
  if (event.reason === "superseded") {
    return [];
  }

  if (event.reason === "completed" || event.reason === "input_required") {
    closeOpenTimelineParts(parts, now);
    return parts;
  }

  // Error or user_stopped
  let targetIdx = -1;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    if (
      (p.type === "text" && p.state === "streaming") ||
      (p.type === "thought" && p.state === "streaming") ||
      (p.type === "tool" &&
        (p.state === "input-streaming" || p.state === "input-available"))
    ) {
      targetIdx = i;
      break;
    }
  }
  if (targetIdx === -1 && parts.length > 0) {
    targetIdx = parts.length - 1;
  }

  for (let i = 0; i < parts.length; i++) {
    if (i === targetIdx) continue;
    const p = parts[i];
    if (p.type === "text" && p.state === "streaming") {
      parts[i] = { ...p, state: "done" };
    } else if (p.type === "thought" && p.state === "streaming") {
      parts[i] = { ...p, state: "done" };
    } else if (
      p.type === "tool" &&
      (p.state === "input-streaming" || p.state === "input-available")
    ) {
      parts[i] = {
        ...p,
        state: "output-available",
        endedAt: p.endedAt ?? now,
      };
    }
  }

  if (targetIdx === -1) {
    parts.push({
      id: `part-end-${now}`,
      type: "thought",
      text: "",
      state: "done",
      titleOverride: metaLabel,
      endReason: event.reason,
      errorMessage: event.message,
    });
  } else {
    const target = parts[targetIdx];
    if (target.type === "tool") {
      parts[targetIdx] = {
        ...target,
        state:
          metaStatus === "error"
            ? "output-error"
            : target.state === "input-streaming" || target.state === "input-available"
              ? "output-available"
              : target.state,
        endedAt: target.endedAt ?? now,
        endReason: event.reason,
        errorMessage: event.message ?? target.errorMessage,
      };
    } else if (target.type === "thought") {
      parts[targetIdx] = {
        ...target,
        state: "done",
        titleOverride: metaLabel ?? target.titleOverride,
        endReason: event.reason,
        errorMessage: event.message,
      };
    } else if (target.type === "text") {
      parts[targetIdx] = { ...target, state: "done" };
    }
  }

  return parts;
}

export function applyAgentEvent(
  state: AgentStreamState,
  event: AgentEvent,
  now: number = Date.now(),
): AgentStreamState {
  const steps = state.traceSteps.map((s) => ({ ...s }));

  if (event.type === "phase_start") {
    const nextParts = applyTimelinePartEvent(state.parts, event, now);
    // Close any previous open trace step before starting a new phase.
    for (let i = 0; i < steps.length; i++) {
      if (steps[i].status === "running") {
        steps[i] = {
          ...steps[i],
          status: undefined,
          endedAt: steps[i].endedAt ?? now,
        };
      }
    }

    if (event.phase === "text") {
      return {
        ...state,
        traceSteps: steps,
        parts: nextParts,
      };
    }

    // Coalesce repeated `tool_use` starts for the exact same tool+path inside a
    // contiguous tool batch (e.g. parallel tool-input streaming followed by execute).
    if (event.phase === "tool_use" && event.tool) {
      for (let i = steps.length - 1; i >= 0; i--) {
        if (steps[i].phase !== "tool_use") break;
        if (steps[i].tool === event.tool) {
          steps[i] = {
            ...steps[i],
            status: "running",
            endedAt: undefined,
          };
          return {
            ...state,
            traceSteps: steps,
            parts: nextParts,
            traceSuperseded: false,
          };
        }
      }
    }

    steps.push({
      id: `trace-${steps.length}-${now}`,
      phase: event.phase,
      tool: event.tool,
      text: "",
      startedAt: now,
      status: "running",
    });

    return {
      ...state,
      traceSteps: steps,
      parts: nextParts,
      traceSuperseded: false,
    };
  }

  if (event.type === "phase_delta") {
    const nextParts = applyTimelinePartEvent(state.parts, event, now);
    if (event.phase === "text") {
      return {
        ...state,
        content: state.content + event.text,
        parts: nextParts,
      };
    }

    let targetIdx = -1;
    for (let i = steps.length - 1; i >= 0; i--) {
      if (steps[i].phase === event.phase && steps[i].status === "running") {
        targetIdx = i;
        break;
      }
    }

    if (targetIdx === -1) {
      steps.push({
        id: `trace-${steps.length}-${now}`,
        phase: event.phase,
        text: event.text,
        startedAt: now,
        status: "running",
      });
    } else {
      steps[targetIdx] = {
        ...steps[targetIdx],
        text: steps[targetIdx].text + event.text,
      };
    }

    return {
      ...state,
      reasoning:
        event.phase === "thinking"
          ? state.reasoning + event.text
          : state.reasoning,
      traceSteps: steps,
      parts: nextParts,
    };
  }

  if (event.type === "phase_end") {
    const nextParts = applyTimelinePartEvent(state.parts, event, now);
    if (event.phase === "text") {
      return {
        ...state,
        parts: nextParts,
      };
    }

    let reasoningDuration = state.reasoningDuration;
    for (let i = steps.length - 1; i >= 0; i--) {
      if (steps[i].phase === event.phase && steps[i].status === "running") {
        steps[i] = {
          ...steps[i],
          status: undefined,
          endedAt: now,
        };
        if (event.phase === "thinking") {
          reasoningDuration = Math.max(
            1,
            Math.round((now - steps[i].startedAt) / 1000),
          );
        }
        break;
      }
    }

    return {
      ...state,
      reasoningDuration,
      traceSteps: steps,
      parts: nextParts,
    };
  }

  if (event.type === "ask_user") {
    const nextParts = applyTimelinePartEvent(state.parts, event, now);
    for (let i = 0; i < steps.length; i++) {
      if (steps[i].status === "running") {
        steps[i] = {
          ...steps[i],
          status: undefined,
          endedAt: steps[i].endedAt ?? now,
        };
      }
    }
    return {
      ...state,
      traceSteps: steps,
      parts: nextParts,
    };
  }

  // event.type === "done"
  const reason: StreamEndReason = event.reason;

  if (reason === "superseded") {
    return assertValidStreamState({
      ...state,
      traceSteps: [],
      parts: [],
      streamEnd: {
        reason: "superseded",
        message: event.message,
        retryable: false,
      },
      traceSuperseded: true,
    });
  }

  if (reason === "completed" || reason === "input_required") {
    const nextParts = applyTimelinePartEvent(state.parts, event, now);
    for (let i = 0; i < steps.length; i++) {
      if (steps[i].status === "running" || steps[i].endedAt === undefined) {
        steps[i] = {
          ...steps[i],
          status: undefined,
          endedAt: steps[i].endedAt ?? now,
        };
      }
    }
    return assertValidStreamState({
      ...state,
      traceSteps: steps,
      parts: nextParts,
      completedAt: new Date(now).toISOString(),
      streamEnd: {
        reason,
        message: event.message,
        retryable: false,
      },
    });
  }

  const meta = getStreamEndReasonMeta(reason);
  const nextParts = applyTimelinePartEvent(
    state.parts,
    event,
    now,
    meta.label,
    meta.traceStatus,
  );

  // Locate last running step, or fallback to the last step if all had ended.
  let targetIdx = -1;
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].status === "running") {
      targetIdx = i;
      break;
    }
  }
  if (targetIdx === -1 && steps.length > 0) {
    targetIdx = steps.length - 1;
  }

  // Resolve any earlier running steps first.
  for (let i = 0; i < steps.length; i++) {
    if (i !== targetIdx && steps[i].status === "running") {
      steps[i] = {
        ...steps[i],
        status: undefined,
        endedAt: steps[i].endedAt ?? now,
      };
    }
  }

  if (targetIdx === -1) {
    steps.push({
      id: `trace-end-${now}`,
      phase: "thinking",
      text: "",
      startedAt: now,
      endedAt: now,
      status: meta.traceStatus,
      titleOverride: meta.label,
      endReason: reason,
      errorMessage: event.message,
    });
  } else {
    steps[targetIdx] = {
      ...steps[targetIdx],
      status: meta.traceStatus,
      endedAt: steps[targetIdx].endedAt ?? now,
      titleOverride: meta.label,
      endReason: reason,
      errorMessage: event.message,
    };
  }

  return assertValidStreamState({
    ...state,
    traceSteps: steps,
    parts: nextParts,
    completedAt: new Date(now).toISOString(),
    streamEnd: {
      reason,
      message: event.message,
      retryable: event.retryable,
    },
  });
}

export function applyRateLimitRetryToStreamState(
  state: AgentStreamState,
  attempt: number,
  now: number = Date.now(),
): AgentStreamState {
  if (!state.traceSteps || state.traceSteps.length === 0) {
    return state;
  }
  const steps = state.traceSteps.map((s) => ({ ...s }));
  const lastIdx = steps.length - 1;
  steps[lastIdx] = {
    ...steps[lastIdx],
    status: "running",
    titleOverride: "Model provider is busy",
    startedAt: now,
    endedAt: undefined,
    endReason: "rate_limited",
    errorMessage: `Retrying automatically (attempt ${attempt})…`,
  };
  return {
    ...state,
    traceSteps: steps,
  };
}

const NAMED_TERMINAL_EVENTS = new Set([
  "run_completed",
  "run_failed",
  "run_cancelled",
  "input_required",
]);

export interface ConsumeAgentSseOptions {
  response: Response;
  onEvent: (event: AgentEvent) => void;
  wasStopRequested?: () => boolean;
  wasSuperseded?: () => boolean;
  /** Highest SSE `id:` already processed; frames with numeric seq <= lastSeq are skipped. */
  initialLastSeq?: number;
  /** Called whenever a strictly newer numeric SSE `id:` is accepted. */
  onSeq?: (seq: number) => void;
}

/**
 * Parses an SSE stream emitting normalized `AgentEvent` frames (`phase_start`,
 * `phase_delta`, `phase_end`, `done`) and named terminal events
 * (`run_completed`, `run_failed`, `run_cancelled`, `input_required`).
 * Deduplicates frames with numeric `seq <= lastSeq` and always returns a
 * terminal `done` event.
 */
export async function consumeAgentSseStream({
  response,
  onEvent,
  wasStopRequested,
  wasSuperseded,
  initialLastSeq = 0,
  onSeq,
}: ConsumeAgentSseOptions): Promise<AgentEvent> {
  const reader = response.body?.getReader();
  if (!reader) {
    const fallback: AgentEvent = wasSuperseded?.()
      ? { type: "done", reason: "superseded", retryable: false }
      : wasStopRequested?.()
        ? { type: "done", reason: "user_stopped", retryable: true }
        : {
            type: "done",
            reason: "connection_lost",
            message: "No response stream available",
            retryable: true,
          };
    onEvent(fallback);
    return fallback;
  }

  const decoder = new TextDecoder();
  let sseBuffer = "";
  let currentEventName = "message";
  let currentEventId: string | null = null;
  let currentDataLines: string[] = [];
  let terminalDone: AgentEvent | null = null;
  let lastSeq = initialLastSeq;
  let shouldClose = false;

  const toTerminalEvent = (
    eventName: string,
    parsed: Partial<AgentEvent>,
  ): AgentEvent => {
    if (parsed.type === "done" && "reason" in parsed && parsed.reason) {
      return parsed as AgentEvent;
    }
    if (eventName === "input_required") {
      return { type: "done", reason: "input_required", retryable: false };
    }
    if (eventName === "run_cancelled") {
      return { type: "done", reason: "user_stopped", retryable: true };
    }
    if (eventName === "run_failed") {
      return { type: "done", reason: "server_error", retryable: true };
    }
    return { type: "done", reason: "completed", retryable: false };
  };

  const flushSseFrame = () => {
    if (currentDataLines.length === 0) {
      currentEventName = "message";
      currentEventId = null;
      return;
    }

    const rawData = currentDataLines.join("\n").trim();
    const eventName = currentEventName;
    const rawId = currentEventId;
    currentEventName = "message";
    currentEventId = null;
    currentDataLines = [];

    if (!rawData || eventName === "ping") {
      return;
    }

    // Deduplicate replayed events strictly by monotonic numeric SSE id.
    let parsedSeq: number | null = null;
    if (rawId !== null && /^\d+$/.test(rawId)) {
      parsedSeq = Number.parseInt(rawId, 10);
      if (parsedSeq <= lastSeq) {
        return;
      }
    }

    try {
      const parsed = JSON.parse(rawData) as AgentEvent;
      if (parsed && typeof parsed === "object" && "type" in parsed) {
        if (parsedSeq !== null) {
          lastSeq = parsedSeq;
          onSeq?.(parsedSeq);
        }
        if (NAMED_TERMINAL_EVENTS.has(eventName) || parsed.type === "done") {
          const term = NAMED_TERMINAL_EVENTS.has(eventName)
            ? toTerminalEvent(eventName, parsed)
            : parsed;
          terminalDone = term;
          shouldClose = true;
          onEvent(term);
          return;
        }
        onEvent(parsed);
      }
    } catch {
      // Ignore malformed SSE keepalive frames
    }
  };

  try {
    while (!shouldClose) {
      const { done, value } = await reader.read();
      if (done) {
        sseBuffer += decoder.decode();
        break;
      }

      sseBuffer += decoder.decode(value, { stream: true });
      const lines = sseBuffer.split("\n");
      sseBuffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
        if (line === "") {
          flushSseFrame();
          if (shouldClose) break;
          continue;
        }
        if (line.startsWith(":")) {
          continue;
        }
        if (line.startsWith("id:")) {
          currentEventId = line.slice(3).trim();
          continue;
        }
        if (line.startsWith("event:")) {
          currentEventName = line.slice(6).trim();
          continue;
        }
        if (line.startsWith("data:")) {
          currentDataLines.push(line.slice(5).trimStart());
          continue;
        }
      }
    }

    if (!shouldClose && sseBuffer.length > 0) {
      const trailing = sseBuffer.endsWith("\r")
        ? sseBuffer.slice(0, -1)
        : sseBuffer;
      if (trailing.startsWith("data:")) {
        currentDataLines.push(trailing.slice(5).trimStart());
      } else if (trailing.startsWith("event:")) {
        currentEventName = trailing.slice(6).trim();
      } else if (trailing.startsWith("id:")) {
        currentEventId = trailing.slice(3).trim();
      }
    }
    if (!shouldClose) {
      flushSseFrame();
    }
  } catch (err) {
    if (!terminalDone) {
      const reason: StreamEndReason = wasSuperseded?.()
        ? "superseded"
        : wasStopRequested?.()
          ? "user_stopped"
          : "connection_lost";
      const synthetic: AgentEvent = {
        type: "done",
        reason,
        message:
          reason === "connection_lost" && err instanceof Error
            ? err.message
            : undefined,
        retryable: reason !== "superseded",
      };
      terminalDone = synthetic;
      onEvent(synthetic);
      return synthetic;
    }
  } finally {
    if (shouldClose) {
      await reader.cancel().catch(() => {});
    }
    try {
      reader.releaseLock();
    } catch {
      // Ignore releaseLock errors if stream already closed
    }
  }

  if (!terminalDone) {
    const reason: StreamEndReason = wasSuperseded?.()
      ? "superseded"
      : wasStopRequested?.()
        ? "user_stopped"
        : "connection_lost";
    const synthetic: AgentEvent = {
      type: "done",
      reason,
      retryable: reason !== "superseded",
    };
    terminalDone = synthetic;
    onEvent(synthetic);
  }

  return terminalDone;
}
