import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MessageBubbleV2 } from "@/components/editor/message-bubble-v2";
import type { ChatMessage } from "@/types/chat";

afterEach(() => {
  cleanup();
});

describe("Accessibility audit for new assistant message UI", () => {
  it("passes axe-core with zero violations on a rich assistant turn", async () => {
    const completedAt = new Date(Date.now() - 10 * 60_000).toISOString();
    const message: ChatMessage = {
      id: "a11y-msg-1",
      role: "assistant",
      content: "Checked App and updated Header and OldBanner.",
      reasoning: "Need to verify imports before updating.",
      reasoningDuration: 2,
      completedAt,
      timestamp: completedAt,
      feedback: "like",
      parts: [
        {
          id: "th-1",
          type: "thought",
          text: "Need to verify imports before updating.",
          state: "done",
          durationSec: 2,
        },
        {
          id: "t-1",
          type: "text",
          text: "First checking `src/App.tsx` lines 2 to 10.",
          state: "done",
        },
        {
          id: "r-1",
          type: "tool",
          tool: "readFile src/App.tsx",
          text: "#L2-10",
          state: "output-available",
          startedAt: 1,
          endedAt: 2,
        },
        {
          id: "t-2",
          type: "text",
          text: "Updating Header and removing OldBanner.",
          state: "done",
        },
        {
          id: "w-1",
          type: "tool",
          tool: "writeFile src/components/Header.tsx",
          text: "+5 -2",
          state: "output-available",
          startedAt: 3,
          endedAt: 4,
        },
        {
          id: "w-2",
          type: "tool",
          tool: "deleteFile src/components/OldBanner.tsx",
          text: "+0 -12",
          state: "output-available",
          startedAt: 5,
          endedAt: 6,
        },
        {
          id: "w-3",
          type: "tool",
          tool: "writeFile src/Broken.tsx",
          text: "Syntax failure",
          state: "output-error",
          startedAt: 7,
          endedAt: 8,
          errorMessage: "Syntax failure",
        },
      ],
    };

    const { container } = render(
      <main>
        <TooltipProvider delayDuration={0}>
          <MessageBubbleV2
            message={message}
            isStreaming={false}
            files={{
              "src/App.tsx": "export default function App() {}",
              "src/components/Header.tsx": "export function Header() {}",
            }}
          />
        </TooltipProvider>
      </main>,
    );

    const results = await axe.run(container, {
      rules: {
        // Color contrast in jsdom has no computed stylesheet; verify structural, ARIA, focus, and semantics
        "color-contrast": { enabled: false },
      },
    });

    expect(results.violations).toEqual([]);

    // Verify accessible names and semantic attributes
    expect(
      screen.getByRole("link", { name: "Open src/App.tsx #L2-10" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open src/components/Header.tsx, +5 -2" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Like response" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Dislike response" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("button", { name: "Copy response" })).toBeInTheDocument();
  });

  it("sets polite aria-live and aria-busy on streaming assistant messages", () => {
    const streamingMsg: ChatMessage = {
      id: "a11y-stream-1",
      role: "assistant",
      content: "",
      timestamp: new Date().toISOString(),
      parts: [
        {
          id: "th-live",
          type: "thought",
          text: "",
          state: "streaming",
          startedAt: Date.now(),
        },
      ],
    };

    const { container } = render(
      <TooltipProvider delayDuration={0}>
        <MessageBubbleV2 message={streamingMsg} isStreaming={true} />
      </TooltipProvider>,
    );

    const msgEl = container.querySelector('[data-slot="message"]');
    expect(msgEl).toHaveAttribute("aria-busy", "true");
    expect(msgEl).toHaveAttribute("aria-live", "polite");
  });
});
