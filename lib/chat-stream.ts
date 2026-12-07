import type { AgentEvent, StreamEndReason } from "../types/agent-events";
import type { AgentStreamEndState, AgentTraceStep } from "../types/chat";
import { getStreamEndReasonMeta } from "./agent-stream-reasons";

export interface AgentStreamState {
  content: string;
  reasoning: string;
  reasoningDuration?: number;
  traceSteps: AgentTraceStep[];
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

export function applyAgentEvent(
  state: AgentStreamState,
  event: AgentEvent,
  now: number = Date.now(),
): AgentStreamState {
  const steps = state.traceSteps.map((s) => ({ ...s }));

  if (event.type === "phase_start") {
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
      traceSuperseded: false,
    };
  }

  if (event.type === "phase_delta") {
    if (event.phase === "text") {
      return {
        ...state,
        content: state.content + event.text,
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
    };
  }

  if (event.type === "phase_end") {
    if (event.phase === "text") {
      return state;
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
    };
  }

  // event.type === "done"
  const reason: StreamEndReason = event.reason;

  if (reason === "superseded") {
    return assertValidStreamState({
      ...state,
      traceSteps: [],
      streamEnd: {
        reason: "superseded",
        message: event.message,
        retryable: false,
      },
      traceSuperseded: true,
    });
  }

  if (reason === "completed") {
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
      streamEnd: {
        reason: "completed",
        message: event.message,
        retryable: false,
      },
    });
  }

  const meta = getStreamEndReasonMeta(reason);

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

export interface ConsumeAgentSseOptions {
  response: Response;
  onEvent: (event: AgentEvent) => void;
  wasStopRequested?: () => boolean;
  wasSuperseded?: () => boolean;
}

/**
 * Parses an SSE stream emitting normalized `AgentEvent` frames (`phase_start`,
 * `phase_delta`, `phase_end`, `done`). Always guarantees a terminal `done` event
 * is dispatched: if the stream terminates unexpectedly without one, resolves to
 * `connection_lost` (or `user_stopped` / `superseded` if client-initiated).
 */
export async function consumeAgentSseStream({
  response,
  onEvent,
  wasStopRequested,
  wasSuperseded,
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
  let currentDataLines: string[] = [];
  let terminalDone: AgentEvent | null = null;

  const flushSseFrame = () => {
    if (currentDataLines.length === 0) {
      currentEventName = "message";
      return;
    }

    const rawData = currentDataLines.join("\n").trim();
    const eventName = currentEventName;
    currentEventName = "message";
    currentDataLines = [];

    if (!rawData || eventName === "ping") {
      return;
    }

    try {
      const parsed = JSON.parse(rawData) as AgentEvent;
      if (parsed && typeof parsed === "object" && "type" in parsed) {
        if (parsed.type === "done") {
          terminalDone = parsed;
        }
        onEvent(parsed);
      }
    } catch {
      // Ignore malformed SSE keepalive frames
    }
  };

  try {
    while (true) {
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
          continue;
        }
        if (line.startsWith(":")) {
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

    if (sseBuffer.length > 0) {
      const trailing = sseBuffer.endsWith("\r")
        ? sseBuffer.slice(0, -1)
        : sseBuffer;
      if (trailing.startsWith("data:")) {
        currentDataLines.push(trailing.slice(5).trimStart());
      } else if (trailing.startsWith("event:")) {
        currentEventName = trailing.slice(6).trim();
      }
    }
    flushSseFrame();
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
