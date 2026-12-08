import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AgentEvent } from "@/types/agent-events";
import type { ChatMessage, ChatToolEvent } from "@/types/chat";
import { applyAgentEvent, applyRateLimitRetryToStreamState } from "@/lib/chat-stream";
import type { RootState } from "../index";

/**
 * Discriminated union for the chat streaming phase.
 * Prevents the illegal state `isStreaming === false && activeRunId !== null`.
 */
type ChatStreamPhase =
  | { phase: "idle" }
  | { phase: "streaming"; runId: string };

interface ChatState {
  messages: ChatMessage[];
  stream: ChatStreamPhase;
}

const initialState: ChatState = {
  messages: [],
  stream: { phase: "idle" },
};

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    setChatMessages(state, action: PayloadAction<ChatMessage[]>) {
      state.messages = action.payload;
    },
    appendChatMessage(state, action: PayloadAction<ChatMessage>) {
      state.messages.push(action.payload);
    },
    updateChatMessage(
      state,
      action: PayloadAction<{ id: string; patch: Partial<ChatMessage> }>,
    ) {
      const idx = state.messages.findIndex((m) => m.id === action.payload.id);
      if (idx !== -1) {
        state.messages[idx] = {
          ...state.messages[idx],
          ...action.payload.patch,
        };
      }
    },
    applyAgentEventToChatMessage(
      state,
      action: PayloadAction<{
        id: string;
        event: AgentEvent;
        now?: number;
      }>,
    ) {
      const msg = state.messages.find((m) => m.id === action.payload.id);
      if (!msg) return;

      const next = applyAgentEvent(
        {
          content: msg.content,
          reasoning: msg.reasoning ?? "",
          reasoningDuration: msg.reasoningDuration,
          traceSteps: msg.traceSteps ?? [],
          parts: msg.parts ?? [],
          completedAt: msg.completedAt,
          streamEnd: msg.streamEnd,
          traceSuperseded: msg.traceSuperseded,
        },
        action.payload.event,
        action.payload.now ?? Date.now(),
      );

      msg.content = next.content;
      msg.reasoning = next.reasoning;
      msg.reasoningDuration = next.reasoningDuration;
      msg.traceSteps = next.traceSteps;
      msg.parts = next.parts;
      msg.completedAt = next.completedAt;
      msg.streamEnd = next.streamEnd;
      msg.traceSuperseded = next.traceSuperseded;
    },
    markRateLimitRetrying(
      state,
      action: PayloadAction<{ id: string; attempt: number; now?: number }>,
    ) {
      const msg = state.messages.find((m) => m.id === action.payload.id);
      if (!msg || !msg.traceSteps || msg.traceSteps.length === 0) return;
      const next = applyRateLimitRetryToStreamState(
        {
          content: msg.content,
          reasoning: msg.reasoning ?? "",
          reasoningDuration: msg.reasoningDuration,
          traceSteps: msg.traceSteps,
          streamEnd: msg.streamEnd,
          traceSuperseded: msg.traceSuperseded,
        },
        action.payload.attempt,
        action.payload.now ?? Date.now(),
      );
      msg.traceSteps = next.traceSteps;
    },
    appendChunkToChatMessage(
      state,
      action: PayloadAction<{ id: string; text: string }>,
    ) {
      const msg = state.messages.find((m) => m.id === action.payload.id);
      if (msg) {
        msg.content += action.payload.text;
      }
    },
    appendReasoningChunkToChatMessage(
      state,
      action: PayloadAction<{ id: string; text: string }>,
    ) {
      const msg = state.messages.find((m) => m.id === action.payload.id);
      if (msg) {
        msg.reasoning = (msg.reasoning ?? "") + action.payload.text;
      }
    },
    appendToolEventToChatMessage(
      state,
      action: PayloadAction<{ id: string; event: ChatToolEvent }>,
    ) {
      const msg = state.messages.find((m) => m.id === action.payload.id);
      if (msg) {
        const events = msg.toolEvents ?? [];
        msg.toolEvents = [...events, action.payload.event];
      }
    },
    setIsStreaming(state, action: PayloadAction<boolean>) {
      if (!action.payload) {
        state.stream = { phase: "idle" };
      } else {
        // Keep existing runId if already streaming, otherwise start idle-streaming
        // (runId will be set by setActiveRunId immediately after)
        if (state.stream.phase !== "streaming") {
          state.stream = { phase: "streaming", runId: "" };
        }
      }
    },
    setActiveRunId(state, action: PayloadAction<string | null>) {
      if (action.payload) {
        state.stream = { phase: "streaming", runId: action.payload };
      } else if (state.stream.phase === "streaming") {
        // Clearing runId without stopping streaming — keep phase but clear id
        state.stream = { phase: "streaming", runId: "" };
      }
    },
    clearChat(state) {
      state.messages = [];
      state.stream = { phase: "idle" };
    },
  },
});

export const {
  setChatMessages,
  appendChatMessage,
  updateChatMessage,
  applyAgentEventToChatMessage,
  markRateLimitRetrying,
  appendChunkToChatMessage,
  appendReasoningChunkToChatMessage,
  appendToolEventToChatMessage,
  setIsStreaming,
  setActiveRunId,
  clearChat,
} = chatSlice.actions;

export const selectChatMessages = (state: RootState) => state.chat.messages;
/** Derived from the discriminated `stream` union. */
export const selectIsStreaming = (state: RootState) =>
  state.chat.stream.phase === "streaming";
/** Derived from the discriminated `stream` union. */
export const selectActiveRunId = (state: RootState) =>
  state.chat.stream.phase === "streaming" ? state.chat.stream.runId || null : null;

export const chatReducer = chatSlice.reducer;
export default chatSlice.reducer;
