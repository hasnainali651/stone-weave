import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MessageBubbleV2 } from "@/components/editor/message-bubble-v2";
import { ChatPanel } from "@/components/editor/chat-panel";
import { applyAgentEvent, createInitialAgentStreamState } from "@/lib/chat-stream";
import { makeStore } from "@/lib/store";
import { setChatMessages } from "@/lib/store/slices/chatSlice";
import type { AgentEvent } from "@/types/agent-events";
import type { ChatMessage } from "@/types/chat";
import type { DisplayBlock } from "@/types/message-parts";

vi.mock("@/lib/feature-flags", () => ({
  isNewMessageUiEnabled: () => true,
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Streaming performance: finished blocks do not re-render", () => {
  it("replays a 25-step recorded stream and skips re-rendering completed blocks", () => {
    const base = 1_700_000_000_000;
    const events: AgentEvent[] = [
      { type: "phase_start", phase: "thinking" },
      { type: "phase_delta", phase: "thinking", text: "Planning edits..." },
      { type: "phase_end", phase: "thinking" },
      { type: "phase_start", phase: "text" },
      { type: "phase_delta", phase: "text", text: "Reading " },
      { type: "phase_delta", phase: "text", text: "entry files first." },
      { type: "phase_start", phase: "tool_use", tool: "readFile src/App.tsx" },
      { type: "phase_delta", phase: "tool_use", text: "#L1-20" },
      { type: "phase_end", phase: "tool_use" },
      { type: "phase_start", phase: "tool_use", tool: "readFile src/index.css" },
      { type: "phase_delta", phase: "tool_use", text: "#L2-10" },
      { type: "phase_end", phase: "tool_use" },
      { type: "phase_start", phase: "text" },
      { type: "phase_delta", phase: "text", text: "Now applying " },
      { type: "phase_delta", phase: "text", text: "updates to " },
      { type: "phase_delta", phase: "text", text: "both files." },
      { type: "phase_start", phase: "tool_use", tool: "writeFile src/App.tsx" },
      { type: "phase_delta", phase: "tool_use", text: "+6 -2" },
      { type: "phase_end", phase: "tool_use" },
      { type: "phase_start", phase: "tool_use", tool: "writeFile src/index.css" },
      { type: "phase_delta", phase: "tool_use", text: "+4 -0" },
      { type: "phase_end", phase: "tool_use" },
      { type: "phase_start", phase: "text" },
      { type: "phase_delta", phase: "text", text: "All done!" },
      { type: "done", reason: "completed", retryable: false },
    ];

    const renderCounts = new Map<string, number>();
    const onBlockRender = (blockId: string) => {
      renderCounts.set(blockId, (renderCounts.get(blockId) ?? 0) + 1);
    };

    const files = {
      "src/App.tsx": "export default function App() {}",
      "src/index.css": "body {}",
    };
    const onOpenFile = vi.fn();

    let stream = createInitialAgentStreamState();
    const buildMsg = (): ChatMessage => ({
      id: "perf-msg-1",
      role: "assistant",
      content: stream.content,
      reasoning: stream.reasoning,
      reasoningDuration: stream.reasoningDuration,
      traceSteps: stream.traceSteps,
      parts: stream.parts,
      completedAt: stream.completedAt,
      streamEnd: stream.streamEnd,
      timestamp: new Date(base).toISOString(),
    });

    const { rerender } = render(
      <TooltipProvider delayDuration={0}>
        <MessageBubbleV2
          message={buildMsg()}
          isStreaming={true}
          files={files}
          onOpenFile={onOpenFile}
          onBlockRender={onBlockRender}
        />
      </TooltipProvider>,
    );

    let thoughtCountAfterFinalizing = 0;
    let firstTextCountAfterFinalizing = 0;
    let readGroupCountAfterFinalizing = 0;

    events.forEach((evt, idx) => {
      stream = applyAgentEvent(stream, evt, base + (idx + 1) * 100);
      const isStillStreaming = evt.type !== "done";

      rerender(
        <TooltipProvider delayDuration={0}>
          <MessageBubbleV2
            message={buildMsg()}
            isStreaming={isStillStreaming}
            files={files}
            onOpenFile={onOpenFile}
            onBlockRender={onBlockRender}
          />
        </TooltipProvider>,
      );

      if (idx === 4) {
        // Thought block finalized when text block #1 started streaming
        const thoughtKey = Array.from(renderCounts.keys()).find((k) =>
          k.startsWith("thought-"),
        )!;
        thoughtCountAfterFinalizing = renderCounts.get(thoughtKey) ?? 0;
      }
      if (idx === 7) {
        // First text block finalized when read-group started
        const textKey = Array.from(renderCounts.keys()).find((k) =>
          k.startsWith("text-"),
        )!;
        firstTextCountAfterFinalizing = renderCounts.get(textKey) ?? 0;
      }
      if (idx === 13) {
        // Read group finalized when second text block started
        const readKey = Array.from(renderCounts.keys()).find((k) =>
          k.startsWith("read-group-"),
        )!;
        readGroupCountAfterFinalizing = renderCounts.get(readKey) ?? 0;
      }
    });

    const thoughtKey = Array.from(renderCounts.keys()).find((k) =>
      k.startsWith("thought-"),
    )!;
    const firstTextKey = Array.from(renderCounts.keys()).find((k) =>
      k.startsWith("text-"),
    )!;
    const readGroupKey = Array.from(renderCounts.keys()).find((k) =>
      k.startsWith("read-group-"),
    )!;

    expect(renderCounts.get(thoughtKey)).toBe(thoughtCountAfterFinalizing);
    expect(renderCounts.get(firstTextKey)).toBe(firstTextCountAfterFinalizing);
    expect(renderCounts.get(readGroupKey)).toBe(readGroupCountAfterFinalizing);
  });
});

describe("Optimistic feedback persistence & rollback", () => {
  it("updates optimistically and rolls back with an error toast when API fails", async () => {
    const store = makeStore();
    store.dispatch(
      setChatMessages([
        {
          id: "msg-fb-1",
          role: "assistant",
          content: "Here is your component.",
          model: "gemini-3.5-flash",
          timestamp: new Date(Date.now() - 60_000).toISOString(),
          completedAt: new Date(Date.now() - 55_000).toISOString(),
          feedback: null,
        },
      ]),
    );

    let rejectFeedback!: (err: Error) => void;
    const onSubmitFeedback = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectFeedback = reject;
        }),
    );

    render(
      <Provider store={store}>
        <ChatPanel
          onSendMessage={vi.fn()}
          onSubmitFeedback={onSubmitFeedback}
        />
      </Provider>,
    );

    const likeBtn = screen.getByRole("button", { name: "Like response" });
    expect(likeBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(likeBtn);
    // Optimistic state updates immediately
    expect(likeBtn).toHaveAttribute("aria-pressed", "true");
    expect(onSubmitFeedback).toHaveBeenCalledWith("msg-fb-1", "like", {
      model: "gemini-3.5-flash",
      hadTools: false,
    });

    // Simulate network failure -> rolls back cleanly
    rejectFeedback(new Error("500 Internal Server Error"));
    await waitFor(() => {
      expect(likeBtn).toHaveAttribute("aria-pressed", "false");
    });

    const { toast } = await import("sonner");
    expect(toast.error).toHaveBeenCalledWith("Failed to save feedback");
  });
});
