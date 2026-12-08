"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChatPanel } from "@/components/editor/chat-panel";
import {
  CodeEditorPanel,
  type EditorTargetRange,
} from "@/components/editor/code-editor-panel";
import { isNewMessageUiEnabled } from "@/lib/feature-flags";
import {
  applyAgentEvent,
  createInitialAgentStreamState,
} from "@/lib/chat-stream";
import {
  parseFileDeepLinkFromSearch,
  type FileLineRange,
} from "@/lib/editor/file-deep-link";
import { resolveSafeProjectPath } from "@/lib/editor/path-safety";
import type { AgentEvent } from "@/types/agent-events";
import type { ChatMessage } from "@/types/chat";

const SAMPLE_FILES: Record<string, string> = {
  "src/App.tsx": [
    "import React from 'react';",
    "import { Header } from './components/Header';",
    "import { Hero } from './components/Hero';",
    "",
    "export default function App() {",
    "  return (",
    "    <div className=\"min-h-screen bg-background text-foreground\">",
    "      <Header title=\"StoneWeave\" />",
    "      <main className=\"mx-auto max-w-4xl p-6\">",
    "        <Hero />",
    "      </main>",
    "    </div>",
    "  );",
    "}",
  ].join("\n"),
  "src/components/Header.tsx": [
    "import React from 'react';",
    "",
    "export function Header({ title }: { title: string }) {",
    "  return (",
    "    <header className=\"flex h-14 items-center justify-between border-b px-6\">",
    "      <span className=\"font-semibold tracking-tight\">{title}</span>",
    "      <nav className=\"flex items-center gap-4 text-sm text-muted-foreground\">",
    "        <a href=\"#features\">Features</a>",
    "        <a href=\"#pricing\">Pricing</a>",
    "      </nav>",
    "    </header>",
    "  );",
    "}",
  ].join("\n"),
  "src/index.css": [
    "@import 'tailwindcss';",
    ":root {",
    "  --spacing-header: 3.5rem;",
    "  --radius-card: 0.75rem;",
    "}",
    "body {",
    "  margin: 0;",
    "  font-family: system-ui, sans-serif;",
    "}",
  ].join("\n"),
  "src/components/OldBanner.tsx": "",
};

function buildFixtureMessages(baseTime: number): ChatMessage[] {

  let s = createInitialAgentStreamState();
  const events: Array<{ evt: AgentEvent; dt: number }> = [
    { evt: { type: "phase_start", phase: "thinking" }, dt: 0 },
    {
      evt: {
        type: "phase_delta",
        phase: "thinking",
        text: "Inspecting App.tsx and Header.tsx first, then applying spacing and cleanup edits.",
      },
      dt: 500,
    },
    { evt: { type: "phase_end", phase: "thinking" }, dt: 2200 },
    { evt: { type: "phase_start", phase: "text" }, dt: 2300 },
    {
      evt: {
        type: "phase_delta",
        phase: "text",
        text: "First I'll read the entry and header files.",
      },
      dt: 2400,
    },
    {
      evt: {
        type: "phase_start",
        phase: "tool_use",
        tool: "readFile src/App.tsx",
      },
      dt: 2500,
    },
    { evt: { type: "phase_delta", phase: "tool_use", text: "#L5-12" }, dt: 2600 },
    { evt: { type: "phase_end", phase: "tool_use" }, dt: 2650 },
    {
      evt: {
        type: "phase_start",
        phase: "tool_use",
        tool: "readFile src/components/Header.tsx",
      },
      dt: 2700,
    },
    { evt: { type: "phase_delta", phase: "tool_use", text: "#L3-11" }, dt: 2750 },
    { evt: { type: "phase_end", phase: "tool_use" }, dt: 2800 },
    { evt: { type: "phase_start", phase: "text" }, dt: 2850 },
    {
      evt: {
        type: "phase_delta",
        phase: "text",
        text: "Now updating the header spacing in `Header.tsx`.",
      },
      dt: 2900,
    },
    {
      evt: {
        type: "phase_start",
        phase: "tool_use",
        tool: "writeFile src/components/Header.tsx",
      },
      dt: 2950,
    },
    { evt: { type: "phase_delta", phase: "tool_use", text: "+6 -2" }, dt: 3000 },
    { evt: { type: "phase_end", phase: "tool_use" }, dt: 3050 },
    { evt: { type: "phase_start", phase: "text" }, dt: 3100 },
    {
      evt: {
        type: "phase_delta",
        phase: "text",
        text: "Next, checking CSS variables in `src/index.css`.",
      },
      dt: 3150,
    },
    {
      evt: {
        type: "phase_start",
        phase: "tool_use",
        tool: "readFile src/index.css",
      },
      dt: 3200,
    },
    { evt: { type: "phase_delta", phase: "tool_use", text: "#L2-6" }, dt: 3250 },
    { evt: { type: "phase_end", phase: "tool_use" }, dt: 3300 },
    { evt: { type: "phase_start", phase: "text" }, dt: 3350 },
    {
      evt: {
        type: "phase_delta",
        phase: "text",
        text: "Finally, updating CSS tokens and removing the obsolete banner.",
      },
      dt: 3400,
    },
    {
      evt: {
        type: "phase_start",
        phase: "tool_use",
        tool: "writeFile src/index.css",
      },
      dt: 3450,
    },
    { evt: { type: "phase_delta", phase: "tool_use", text: "+3 -1" }, dt: 3500 },
    { evt: { type: "phase_end", phase: "tool_use" }, dt: 3550 },
    {
      evt: {
        type: "phase_start",
        phase: "tool_use",
        tool: "deleteFile src/components/OldBanner.tsx",
      },
      dt: 3600,
    },
    { evt: { type: "phase_delta", phase: "tool_use", text: "+0 -12" }, dt: 3650 },
    { evt: { type: "phase_end", phase: "tool_use" }, dt: 3700 },
    { evt: { type: "done", reason: "completed", retryable: false }, dt: 3800 },
  ];

  for (const item of events) {
    s = applyAgentEvent(s, item.evt, baseTime + item.dt);
  }

  return [
    {
      id: "dev-user-1",
      role: "user",
      content: "Tighten the header spacing and clean up the old banner.",
      timestamp: new Date(baseTime - 5000).toISOString(),
      mode: "agent",
    },
    {
      id: "dev-assistant-1",
      role: "assistant",
      content: s.content,
      reasoning: s.reasoning,
      reasoningDuration: s.reasoningDuration,
      traceSteps: s.traceSteps,
      parts: s.parts,
      streamEnd: s.streamEnd,
      completedAt: s.completedAt,
      timestamp: new Date(baseTime).toISOString(),
      mode: "agent",
    },
  ];
}

export function MessageUiDevHarness({
  initialAnchorMs,
}: {
  initialAnchorMs: number;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    buildFixtureMessages(initialAnchorMs),
  );
  const [files, setFiles] = useState<Record<string, string>>(() => ({
    "src/App.tsx": SAMPLE_FILES["src/App.tsx"],
    "src/components/Header.tsx": SAMPLE_FILES["src/components/Header.tsx"],
    "src/index.css": SAMPLE_FILES["src/index.css"],
  }));
  const [activeFile, setActiveFile] = useState<string>(() => {
    if (typeof window === "undefined") return "src/App.tsx";
    const initial = parseFileDeepLinkFromSearch(window.location.search);
    return initial && SAMPLE_FILES[initial.path] !== undefined && initial.path !== "src/components/OldBanner.tsx"
      ? initial.path
      : "src/App.tsx";
  });
  const [targetRange, setTargetRange] = useState<EditorTargetRange | null>(() => {
    if (typeof window === "undefined") return null;
    const initial = parseFileDeepLinkFromSearch(window.location.search);
    if (!initial || SAMPLE_FILES[initial.path] === undefined || initial.path === "src/components/OldBanner.tsx") {
      return null;
    }
    return {
      path: initial.path,
      startLine: initial.startLine,
      endLine: initial.endLine,
      nonce: 1,
    };
  });
  const [isStreaming, setIsStreaming] = useState(false);
  const flagEnabled = isNewMessageUiEnabled();
  const nonceRef = useRef(1);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    document.title = `Message UI Dev (${flagEnabled ? "FLAG ON" : "FLAG OFF"})`;
  }, [flagEnabled]);

  useEffect(() => {
    const onPopState = () => {
      const target = parseFileDeepLinkFromSearch(window.location.search);
      if (!target || files[target.path] === undefined) return;
      setActiveFile(target.path);
      nonceRef.current += 1;
      setTargetRange({
        path: target.path,
        startLine: target.startLine,
        endLine: target.endLine,
        nonce: nonceRef.current,
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [files]);

  const handleOpenFile = useCallback((path: string, range?: FileLineRange) => {
    const safe = resolveSafeProjectPath(path);
    if (!safe.valid || !safe.normalizedPath) return;
    setActiveFile(safe.normalizedPath);
    nonceRef.current += 1;
    setTargetRange({
      path: safe.normalizedPath,
      startLine: range?.startLine,
      endLine: range?.endLine,
      nonce: nonceRef.current,
    });
  }, []);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) {
      window.clearTimeout(t);
    }
    timersRef.current = [];
  }, []);

  const runSimulatedStream = useCallback(
    (prompt: string) => {
      clearTimers();
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `dev-user-${now}`,
        role: "user",
        content: prompt,
        timestamp: new Date(now).toISOString(),
        mode: "agent",
      };
      const aiId = `dev-ai-${now + 1}`;
      const aiMsg: ChatMessage = {
        id: aiId,
        role: "assistant",
        content: "",
        timestamp: new Date(now + 1).toISOString(),
        mode: "agent",
      };
      setMessages((prev) => [...prev, userMsg, aiMsg]);
      setIsStreaming(true);

      const timeline: Array<{ delay: number; evt: AgentEvent }> = [
        { delay: 100, evt: { type: "phase_start", phase: "thinking" } },
        {
          delay: 300,
          evt: {
            type: "phase_delta",
            phase: "thinking",
            text: "Planning read-write-read-write sequence...",
          },
        },
        { delay: 800, evt: { type: "phase_end", phase: "thinking" } },
        { delay: 900, evt: { type: "phase_start", phase: "text" } },
        {
          delay: 1000,
          evt: {
            type: "phase_delta",
            phase: "text",
            text: "Reading `src/App.tsx` while stream continues...",
          },
        },
        {
          delay: 1100,
          evt: {
            type: "phase_start",
            phase: "tool_use",
            tool: "readFile src/App.tsx",
          },
        },
        {
          delay: 1200,
          evt: { type: "phase_delta", phase: "tool_use", text: "#L5-10" },
        },
        { delay: 1300, evt: { type: "phase_end", phase: "tool_use" } },
        { delay: 2500, evt: { type: "phase_start", phase: "text" } },
        {
          delay: 2600,
          evt: {
            type: "phase_delta",
            phase: "text",
            text: "Writing updates to `src/components/Header.tsx`...",
          },
        },
        {
          delay: 2800,
          evt: {
            type: "phase_start",
            phase: "tool_use",
            tool: "writeFile src/components/Header.tsx",
          },
        },
        {
          delay: 3200,
          evt: { type: "phase_delta", phase: "tool_use", text: "+4 -1" },
        },
        { delay: 3300, evt: { type: "phase_end", phase: "tool_use" } },
        {
          delay: 3500,
          evt: { type: "done", reason: "completed", retryable: false },
        },
      ];

      let streamState = createInitialAgentStreamState();
      timeline.forEach((step) => {
        const id = window.setTimeout(() => {
          streamState = applyAgentEvent(streamState, step.evt, now + step.delay);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiId
                ? {
                  ...m,
                  content: streamState.content,
                  reasoning: streamState.reasoning,
                  reasoningDuration: streamState.reasoningDuration,
                  traceSteps: streamState.traceSteps,
                  parts: streamState.parts,
                  completedAt: streamState.completedAt,
                  streamEnd: streamState.streamEnd,
                }
                : m,
            ),
          );
          if (step.evt.type === "done") {
            setIsStreaming(false);
          }
        }, step.delay);
        timersRef.current.push(id);
      });
    },
    [clearTimers],
  );

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground">
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-border px-4 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-semibold">StoneWeave Message UI Harness</span>
          <button
            type="button"
            onClick={() => runSimulatedStream("Live stream deep-link check")}
            className="rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] hover:bg-muted cursor-pointer"
          >
            Simulate live stream
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span
            data-testid="active-file-badge"
            className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-[11px]"
          >
            {activeFile}
            {targetRange?.startLine ? `#L${targetRange.startLine}-${targetRange.endLine ?? targetRange.startLine}` : ""}
          </span>
          <span
            data-testid="flag-badge"
            className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-[11px]"
          >
            NEXT_PUBLIC_NEW_MESSAGE_UI={flagEnabled ? "true" : "false"}
          </span>
        </div>
      </header>
      <div className="flex min-h-0 w-full flex-1">
        <div className="flex min-h-0 w-[44%] border-r border-border">
          <ChatPanel
            messages={messages}
            isStreaming={isStreaming}
            onSendMessage={runSimulatedStream}
            onStop={() => {
              clearTimers();
              setIsStreaming(false);
            }}
            files={files}
            onOpenFile={handleOpenFile}
          />
        </div>
        <div className="flex min-h-0 flex-1">
          <CodeEditorPanel
            files={files}
            activeFile={activeFile}
            targetRange={targetRange}
            onActiveFileChange={handleOpenFile}
            onFileContentChange={(path, content) =>
              setFiles((prev) => ({ ...prev, [path]: content }))
            }
          />
        </div>
      </div>
    </div>
  );
}
