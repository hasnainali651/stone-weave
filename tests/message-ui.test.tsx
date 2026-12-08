import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MessageResponse } from "@/components/ai-elements/message";
import { FileActivityGroup } from "@/components/editor/file-activity-group";
import { MessageBubble } from "@/components/editor/message-bubble";
import { ResponseFooter } from "@/components/editor/response-footer";
import { ThoughtBlock } from "@/components/editor/thought-block";
import { applyAgentEvent, createInitialAgentStreamState } from "@/lib/chat-stream";
import type { AgentEvent } from "@/types/agent-events";
import type { ChatMessage } from "@/types/chat";
import type {
  ReadGroupDisplayBlock,
  WriteGroupDisplayBlock,
} from "@/types/message-parts";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function withTooltip(node: React.ReactElement) {
  return <TooltipProvider delayDuration={0}>{node}</TooltipProvider>;
}

describe("ThoughtBlock", () => {
  it("renders icon-free streaming and finished states and expands on click", () => {
    const { rerender, container } = render(
      <ThoughtBlock
        block={{
          kind: "thought",
          id: "th-1",
          text: "",
          state: "streaming",
          isLive: true,
        }}
      />,
    );

    expect(screen.getByText("Thinking")).toBeInTheDocument();
    expect(container.querySelectorAll("svg").length).toBe(0);

    rerender(
      <ThoughtBlock
        block={{
          kind: "thought",
          id: "th-1",
          text: "Inspecting imports before editing.",
          state: "done",
          durationSec: 3,
          isLive: false,
        }}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Thought for 3s" });
    expect(trigger).toBeInTheDocument();
    expect(container.querySelectorAll("svg").length).toBe(0);

    fireEvent.click(trigger);
    expect(screen.getByText("Inspecting imports before editing.")).toBeVisible();
  });
});

describe("FileActivityGroup row states and interactions", () => {
  it("renders read rows as real links with #L ranges and supports deep-link clicks", () => {
    const onOpenFile = vi.fn();
    const block: ReadGroupDisplayBlock = {
      kind: "read-group",
      id: "rg-1",
      label: "Reading files",
      isLive: false,
      rows: [
        {
          id: "r1",
          path: "src/components/editor/Header.tsx",
          startLine: 2,
          endLine: 10,
          state: "output-available",
        },
        {
          id: "r2",
          path: "src/assets/logo.png",
          state: "output-available",
        },
      ],
    };

    render(
      withTooltip(
        <FileActivityGroup
          block={block}
          files={{
            "src/components/editor/Header.tsx": "export function Header() {}",
            "src/assets/logo.png": "<binary>",
          }}
          onOpenFile={onOpenFile}
        />,
      ),
    );

    expect(screen.getByText("Reading files")).toBeInTheDocument();
    const headerLink = screen.getByRole("link", {
      name: "Open src/components/editor/Header.tsx #L2-10",
    });
    expect(headerLink).toHaveAttribute(
      "href",
      expect.stringContaining("file=src%2Fcomponents%2Feditor%2FHeader.tsx"),
    );
    expect(headerLink).toHaveAttribute(
      "href",
      expect.stringContaining("line=2-10"),
    );
    expect(screen.getByText("#L2-10")).toBeInTheDocument();

    // Normal left click triggers shallow navigation & onOpenFile
    fireEvent.click(headerLink);
    expect(onOpenFile).toHaveBeenCalledWith(
      "src/components/editor/Header.tsx",
      { startLine: 2, endLine: 10 },
    );
    expect(window.location.search).toContain("line=2-10");

    // Ctrl-click leaves browser default link behavior alone
    onOpenFile.mockClear();
    fireEvent.click(headerLink, { ctrlKey: true });
    expect(onOpenFile).not.toHaveBeenCalled();

    // Binary/unknown file is also a normal link
    expect(
      screen.getByRole("link", { name: "Open src/assets/logo.png" }),
    ).toBeInTheDocument();
  });

  it("renders skeleton, error, deleted-later, blocked traversal, and delete-only +0 -N states", () => {
    const block: WriteGroupDisplayBlock = {
      kind: "write-group",
      id: "wg-1",
      label: "Writing files",
      isLive: true,
      rows: [
        {
          id: "w-skel",
          added: 0,
          removed: 0,
          hasStats: false,
          state: "input-streaming",
        },
        {
          id: "w-err",
          path: "src/Broken.tsx",
          added: 0,
          removed: 0,
          hasStats: false,
          state: "output-error",
          errorText: "Syntax failure",
        },
        {
          id: "w-missing",
          path: "src/RemovedLater.tsx",
          added: 3,
          removed: 1,
          hasStats: true,
          state: "output-available",
        },
        {
          id: "w-traversal",
          path: "../../etc/passwd",
          added: 1,
          removed: 0,
          hasStats: true,
          state: "output-available",
        },
        {
          id: "w-delete",
          path: "src/Old.tsx",
          added: 0,
          removed: 12,
          hasStats: true,
          isDelete: true,
          state: "output-available",
        },
      ],
    };

    const { container } = render(
      withTooltip(
        <FileActivityGroup
          block={block}
          files={{ "src/Old.tsx": "deleted after? keep present for link test" }}
        />,
      ),
    );

    expect(screen.getByLabelText("Loading file path")).toBeInTheDocument();
    expect(screen.getByText("Error")).toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="file-activity-missing"]'),
    ).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(screen.getByText("+0")).toBeInTheDocument();
    expect(screen.getByText("-12")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Broken\.tsx/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /passwd/ }),
    ).not.toBeInTheDocument();
  });

  it("collapses long file groups past threshold and expands in place on +N more", () => {
    const rows = Array.from({ length: 8 }, (_, idx) => ({
      id: `r-${idx}`,
      path: `src/file-${idx}.tsx`,
      startLine: 1,
      endLine: 10,
      state: "output-available" as const,
    }));

    render(
      withTooltip(
        <FileActivityGroup
          block={{
            kind: "read-group",
            id: "rg-long",
            label: "Reading files",
            isLive: false,
            rows,
          }}
          files={Object.fromEntries(rows.map((r) => [r.path, "code"]))}
        />,
      ),
    );

    expect(screen.getByText("file-0.tsx")).toBeInTheDocument();
    expect(screen.queryByText("file-7.tsx")).not.toBeInTheDocument();
    const moreBtn = screen.getByRole("button", { name: "+3 more" });
    fireEvent.click(moreBtn);
    expect(screen.getByText("file-7.tsx")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show fewer" })).toBeInTheDocument();
  });
});

describe("MessageBubbleV2 read-write-read-write sequence and footer", () => {
  it("renders separate read/write components in order with explanation text before each, and footer only after completion", () => {
    const base = Date.now() - 10 * 60_000 - 5_000;
    let stream = createInitialAgentStreamState();
    const seq: AgentEvent[] = [
      { type: "phase_start", phase: "text" },
      { type: "phase_delta", phase: "text", text: "Step 1: reading App." },
      { type: "phase_start", phase: "tool_use", tool: "readFile src/App.tsx" },
      { type: "phase_delta", phase: "tool_use", text: "#L2-10" },
      { type: "phase_end", phase: "tool_use" },
      { type: "phase_start", phase: "text" },
      { type: "phase_delta", phase: "text", text: "Step 2: writing App." },
      { type: "phase_start", phase: "tool_use", tool: "writeFile src/App.tsx" },
      { type: "phase_delta", phase: "tool_use", text: "+4 -1" },
      { type: "phase_end", phase: "tool_use" },
      { type: "phase_start", phase: "text" },
      { type: "phase_delta", phase: "text", text: "Step 3: reading CSS." },
      { type: "phase_start", phase: "tool_use", tool: "readFile src/index.css" },
      { type: "phase_delta", phase: "tool_use", text: "#L1-20" },
      { type: "phase_end", phase: "tool_use" },
      { type: "phase_start", phase: "text" },
      { type: "phase_delta", phase: "text", text: "Step 4: deleting Legacy." },
      { type: "phase_start", phase: "tool_use", tool: "deleteFile src/Legacy.tsx" },
      { type: "phase_delta", phase: "tool_use", text: "+0 -9" },
      { type: "phase_end", phase: "tool_use" },
      { type: "done", reason: "completed", retryable: false },
    ];
    seq.forEach((evt, idx) => {
      stream = applyAgentEvent(stream, evt, base + idx * 100);
    });

    const msg: ChatMessage = {
      id: "m-seq",
      role: "assistant",
      content: stream.content,
      traceSteps: stream.traceSteps,
      parts: stream.parts,
      completedAt: stream.completedAt,
      streamEnd: stream.streamEnd,
      timestamp: new Date(base).toISOString(),
    };

    const { container, rerender } = render(
      withTooltip(
        <MessageBubble
          message={msg}
          isStreaming={true}
          files={{
            "src/App.tsx": "a",
            "src/index.css": "b",
            "src/Legacy.tsx": "c",
          }}
        />,
      ),
    );

    // Footer must NOT appear while streaming
    expect(screen.queryByRole("button", { name: "Copy response" })).not.toBeInTheDocument();

    rerender(
      withTooltip(
        <MessageBubble
          message={msg}
          isStreaming={false}
          files={{
            "src/App.tsx": "a",
            "src/index.css": "b",
            "src/Legacy.tsx": "c",
          }}
        />,
      ),
    );

    const groups = Array.from(
      container.querySelectorAll('[data-slot="file-activity-group"]'),
    );
    expect(groups.map((el) => el.getAttribute("data-variant"))).toEqual([
      "read",
      "write",
      "read",
      "write",
    ]);

    // Order check: Step 1 text precedes first Reading files, Step 2 precedes first Writing files, etc.
    const html = container.innerHTML;
    expect(html.indexOf("Step 1: reading App.")).toBeLessThan(
      html.indexOf("Reading files"),
    );
    expect(html.indexOf("Step 2: writing App.")).toBeLessThan(
      html.indexOf("Writing files"),
    );
    expect(html.indexOf("Step 4: deleting Legacy.")).toBeLessThan(
      html.indexOf("+0"),
    );

    const msgRoot = container.querySelector('[data-slot="message"]');
    expect(msgRoot).toHaveClass("flex-col");
    expect(screen.getByRole("button", { name: "Copy response" })).toBeInTheDocument();
    const timeEl = screen.getByText("10min ago");
    expect(timeEl).toBeInTheDocument();
    expect(timeEl).toHaveClass("whitespace-nowrap");
  });
});

describe("MessageResponse markdown typography", () => {
  it("renders headings, paragraphs, and lists with compact chat proportions instead of oversized headings or inside markers", () => {
    const markdown = [
      "# Main Heading",
      "",
      "## Summary",
      "",
      "First conclusion paragraph.",
      "",
      "- Bullet one",
      "- Bullet two",
      "",
      "1. Step one",
      "2. Step two",
      "",
      "### Details",
      "",
      "Second paragraph.",
    ].join("\n");

    const { container } = render(<MessageResponse>{markdown}</MessageResponse>);

    const h1 = container.querySelector("h1");
    const h2 = container.querySelector("h2");
    const h3 = container.querySelector("h3");
    const ul = container.querySelector("ul");
    const ol = container.querySelector("ol");

    expect(h1).toHaveClass("text-base");
    expect(h1).not.toHaveClass("text-3xl");

    expect(h2).toHaveClass("text-[15px]");
    expect(h2).not.toHaveClass("text-2xl");

    expect(h3).toHaveClass("text-sm");
    expect(h3).not.toHaveClass("text-xl");

    expect(ul).toHaveClass("list-disc", "list-outside", "pl-5");
    expect(ul).not.toHaveClass("list-inside");

    expect(ol).toHaveClass("list-decimal", "list-outside", "pl-5");
    expect(ol).not.toHaveClass("list-inside");

    expect(screen.getByText("First conclusion paragraph.")).toBeInTheDocument();
    expect(screen.getByText("Bullet one")).toBeInTheDocument();
    expect(screen.getByText("Step one")).toBeInTheDocument();
  });
});

describe("ResponseFooter", () => {
  it("copies plain text only, toggles mutually exclusive feedback, and displays relative time", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const onFeedback = vi.fn();

    const tenMinsAgo = new Date(Date.now() - 10 * 60_000).toISOString();

    const { rerender } = render(
      withTooltip(
        <ResponseFooter
          messageId="m-foot"
          copyText="Human explanation only."
          completedTimestamp={tenMinsAgo}
          feedback={null}
          onFeedback={onFeedback}
        />,
      ),
    );

    const copyBtn = screen.getByRole("button", { name: "Copy response" });
    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("Human explanation only.");
      expect(
        screen.getByRole("button", { name: "Copied response" }),
      ).toBeInTheDocument();
    });

    const likeBtn = screen.getByRole("button", { name: "Like response" });
    const dislikeBtn = screen.getByRole("button", { name: "Dislike response" });
    expect(likeBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(likeBtn);
    expect(onFeedback).toHaveBeenLastCalledWith("m-foot", "like");

    rerender(
      withTooltip(
        <ResponseFooter
          messageId="m-foot"
          copyText="Human explanation only."
          completedTimestamp={tenMinsAgo}
          feedback="like"
          onFeedback={onFeedback}
        />,
      ),
    );
    expect(likeBtn).toHaveAttribute("aria-pressed", "true");

    // Pressing active like clears it
    fireEvent.click(likeBtn);
    expect(onFeedback).toHaveBeenLastCalledWith("m-foot", null);

    // Pressing dislike switches cleanly
    fireEvent.click(dislikeBtn);
    expect(onFeedback).toHaveBeenLastCalledWith("m-foot", "dislike");

    expect(screen.getByText("10min ago")).toBeInTheDocument();
  });
});

describe("MessageResponse markdown typography", () => {
  it("renders headings, paragraphs, and lists with compact chat proportions instead of oversized headings or inside markers", () => {
    const markdown = [
      "# Main Heading",
      "",
      "## Summary",
      "",
      "First conclusion paragraph.",
      "",
      "- Bullet one",
      "- Bullet two",
      "",
      "1. Step one",
      "2. Step two",
      "",
      "### Details",
      "",
      "Second paragraph.",
    ].join("\n");

    const { container } = render(<MessageResponse>{markdown}</MessageResponse>);

    const h1 = container.querySelector("h1");
    const h2 = container.querySelector("h2");
    const h3 = container.querySelector("h3");
    const ul = container.querySelector("ul");
    const ol = container.querySelector("ol");

    expect(h1).toHaveClass("text-base");
    expect(h1).not.toHaveClass("text-3xl");

    expect(h2).toHaveClass("text-[15px]");
    expect(h2).not.toHaveClass("text-2xl");

    expect(h3).toHaveClass("text-sm");
    expect(h3).not.toHaveClass("text-xl");

    expect(ul).toHaveClass("list-disc", "list-outside", "pl-5");
    expect(ul).not.toHaveClass("list-inside");

    expect(ol).toHaveClass("list-decimal", "list-outside", "pl-5");
    expect(ol).not.toHaveClass("list-inside");

    expect(screen.getByText("First conclusion paragraph.")).toBeInTheDocument();
    expect(screen.getByText("Bullet one")).toBeInTheDocument();
    expect(screen.getByText("Step one")).toBeInTheDocument();
  });
});
