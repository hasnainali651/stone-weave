import type {
  AgentTraceStep,
  ChatMessage,
  ChatTimelinePart,
} from "../../types/chat";
import type {
  MessagePart,
  ReadFileToolPart,
  ThoughtMessagePart,
  ToolPartState,
  UnknownToolPart,
  WriteFileToolPart,
} from "../../types/message-parts";
import {
  isDeleteToolName,
  parseToolLabel,
  resolveToolDisplayKind,
} from "./tool-registry";
import { isValidProjectFilePath } from "./path-safety";

const COMPLETE_THINK_REGEX =
  /<(?:think|thought|reasoning)>([\s\S]*?)<\/(?:think|thought|reasoning)>/i;
const STREAMING_THINK_REGEX = /<(?:think|thought|reasoning)>([\s\S]*)$/i;
const FILES_TAG_REGEX = /<file\s+path="([^"]+)">\n?([\s\S]*?)\n?<\/file>/g;
const PARTIAL_FILE_REGEX = /<file\s+path="[^"]+">[\s\S]*$/;

export interface AdaptMessageOptions {
  isStreaming?: boolean;
}

export function stripThinkTags(content: string, isStreaming = false): string {
  let cleaned = content.replace(COMPLETE_THINK_REGEX, "");
  if (isStreaming) {
    cleaned = cleaned.replace(STREAMING_THINK_REGEX, "");
  }
  return cleaned;
}

export function stripFileTags(content: string, isStreaming = false): string {
  let cleaned = content
    .replace(FILES_TAG_REGEX, "")
    .replace(/\n{3,}/g, "\n\n");
  if (isStreaming) {
    cleaned = cleaned.replace(PARTIAL_FILE_REGEX, "");
  }
  cleaned = cleaned.replace(/<\/file>/g, "");
  return cleaned.trim();
}

export function cleanExplanationText(
  content: string,
  isStreaming = false,
): string {
  if (typeof content !== "string" || !content) return "";
  return stripFileTags(stripThinkTags(content, isStreaming), isStreaming);
}

export function parseLineRangeFromText(text: string): {
  startLine?: number;
  endLine?: number;
} {
  if (typeof text !== "string" || !text) return {};
  const matches = Array.from(text.matchAll(/#L(\d+)(?:-(\d+))?/g));
  if (matches.length === 0) return {};
  const last = matches[matches.length - 1];
  const startLine = Number.parseInt(last[1], 10);
  const endLine = last[2] ? Number.parseInt(last[2], 10) : startLine;
  if (!Number.isFinite(startLine) || startLine < 1) return {};
  return {
    startLine,
    endLine: Number.isFinite(endLine) && endLine >= startLine ? endLine : startLine,
  };
}

export function sumDiffStatsFromText(text: string): {
  added: number;
  removed: number;
  hasStats: boolean;
} {
  if (typeof text !== "string" || !text) {
    return { added: 0, removed: 0, hasStats: false };
  }
  const matches = Array.from(text.matchAll(/\+(\d+)\s+-(\d+)/g));
  if (matches.length === 0) {
    return { added: 0, removed: 0, hasStats: false };
  }
  let added = 0;
  let removed = 0;
  for (const m of matches) {
    added += Number.parseInt(m[1], 10) || 0;
    removed += Number.parseInt(m[2], 10) || 0;
  }
  return { added, removed, hasStats: true };
}

function normalizeToolState(
  rawState: ToolPartState,
  isStreaming: boolean,
): ToolPartState {
  if (!isStreaming && (rawState === "input-streaming" || rawState === "input-available")) {
    return "output-available";
  }
  return rawState;
}

function buildToolPart(params: {
  id: string;
  rawTool?: string;
  text: string;
  state: ToolPartState;
  errorText?: string;
}): ReadFileToolPart | WriteFileToolPart | UnknownToolPart {
  const { id, rawTool, text, state, errorText } = params;
  const { toolName, path } = parseToolLabel(rawTool);
  const kind = resolveToolDisplayKind(toolName);

  if (kind === "read") {
    const range = parseLineRangeFromText(text);
    return {
      kind: "read",
      id,
      toolName,
      path,
      startLine: range.startLine,
      endLine: range.endLine,
      state,
      errorText,
    };
  }

  if (kind === "write") {
    const stats = sumDiffStatsFromText(text);
    const isDelete = isDeleteToolName(toolName);
    return {
      kind: "write",
      id,
      toolName,
      path,
      added: stats.added,
      removed: stats.removed,
      hasStats: stats.hasStats,
      isDelete,
      state,
      errorText,
    };
  }

  return {
    kind: "unknown-tool",
    id,
    toolName,
    path,
    output: text?.trim() ? text.trim() : undefined,
    state,
    errorText,
  };
}

function adaptTimelineParts(
  parts: ChatTimelinePart[],
  isStreaming: boolean,
): MessagePart[] {
  const out: MessagePart[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part || typeof part !== "object") continue;

    if (part.type === "step-start") {
      out.push({ kind: "step-start", id: `step-${i}` });
      continue;
    }

    if (part.type === "ask-user") {
      out.push({
        kind: "ask-user",
        id: part.id || `ask-${i}`,
        setId: part.setId,
        status: part.status,
      });
      continue;
    }

    if (part.type === "text") {
      const cleaned = cleanExplanationText(part.text, isStreaming);
      if (!cleaned) continue;
      out.push({
        kind: "text",
        id: part.id || `text-${i}`,
        text: cleaned,
        state: isStreaming && part.state === "streaming" ? "streaming" : "done",
      });
      continue;
    }

    if (part.type === "thought") {
      const state =
        isStreaming && part.state === "streaming" ? "streaming" : "done";
      out.push({
        kind: "thought",
        id: part.id || `thought-${i}`,
        text: typeof part.text === "string" ? part.text.trim() : "",
        state,
        durationSec: part.durationSec,
        titleOverride: part.titleOverride,
        endReason: part.endReason,
        errorMessage: part.errorMessage,
      });
      continue;
    }

    if (part.type === "tool") {
      const state = normalizeToolState(part.state, isStreaming);
      const errorText =
        state === "output-error"
          ? part.errorMessage || part.text?.trim() || "Tool failed"
          : undefined;
      out.push(
        buildToolPart({
          id: part.id || `tool-${i}`,
          rawTool: part.tool,
          text: part.text ?? "",
          state,
          errorText,
        }),
      );
    }
  }

  return out;
}

function adaptTraceStepsFallback(
  message: ChatMessage,
  isStreaming: boolean,
): MessagePart[] {
  const parts: MessagePart[] = [];
  const rawContent = typeof message.content === "string" ? message.content : "";
  const cleanedContent = cleanExplanationText(rawContent, isStreaming);
  const steps: AgentTraceStep[] = Array.isArray(message.traceSteps)
    ? message.traceSteps
    : [];
  const hasToolSteps = steps.some((s) => s?.phase === "tool_use");

  let preToolText = "";
  let postToolText = cleanedContent;

  if (cleanedContent && hasToolSteps) {
    const summaryMatch = cleanedContent.match(/(?:^|\n)(##\s+Summary\b[\s\S]*)$/);
    if (summaryMatch && summaryMatch.index !== undefined) {
      const splitIdx =
        cleanedContent[summaryMatch.index] === "\n"
          ? summaryMatch.index + 1
          : summaryMatch.index;
      preToolText = cleanedContent.slice(0, splitIdx).trim();
      postToolText = cleanedContent.slice(splitIdx).trim();
    } else {
      preToolText = cleanedContent;
      postToolText = "";
    }
  }

  if (preToolText) {
    parts.push({
      kind: "text",
      id: `${message.id}-pre`,
      text: preToolText,
      state: "done",
    });
  }

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!step || typeof step !== "object") continue;

    if (step.phase === "thinking") {
      const isStepRunning = isStreaming && step.status === "running";
      const durationSec =
        step.endedAt !== undefined
          ? Math.max(1, Math.round((step.endedAt - step.startedAt) / 1000))
          : message.reasoningDuration;
      const thoughtPart: ThoughtMessagePart = {
        kind: "thought",
        id: step.id || `${message.id}-thought-${i}`,
        text: typeof step.text === "string" ? step.text.trim() : "",
        state: isStepRunning ? "streaming" : "done",
        durationSec,
        titleOverride: step.titleOverride,
        endReason: step.endReason,
        errorMessage: step.errorMessage,
      };
      parts.push(thoughtPart);
      continue;
    }

    if (step.phase === "tool_use") {
      const isRunning = isStreaming && step.status === "running";
      const isError = step.status === "error";
      const { path } = parseToolLabel(step.tool);
      const state: ToolPartState = isError
        ? "output-error"
        : isRunning
          ? path
            ? "input-available"
            : "input-streaming"
          : "output-available";
      parts.push(
        buildToolPart({
          id: step.id || `${message.id}-tool-${i}`,
          rawTool: step.tool,
          text: step.text ?? "",
          state,
          errorText: isError
            ? step.errorMessage || step.text?.trim() || "Tool failed"
            : undefined,
        }),
      );
    }
  }

  if (postToolText) {
    parts.push({
      kind: "text",
      id: `${message.id}-post`,
      text: postToolText,
      state: isStreaming ? "streaming" : "done",
    });
  }

  return parts;
}

function adaptLegacyPlainTextMessage(
  message: ChatMessage,
  isStreaming: boolean,
): MessagePart[] {
  const parts: MessagePart[] = [];
  const rawContent = typeof message.content === "string" ? message.content : "";

  // 1. Reasoning from explicit field or <think> tags
  let reasoningText =
    typeof message.reasoning === "string" ? message.reasoning.trim() : "";
  let isReasoningStreaming =
    Boolean(isStreaming) && reasoningText.length > 0 && rawContent.trim().length === 0;

  if (!reasoningText && rawContent) {
    const completeMatch = rawContent.match(COMPLETE_THINK_REGEX);
    if (completeMatch) {
      reasoningText = completeMatch[1].trim();
    } else if (isStreaming) {
      const streamingMatch = rawContent.match(STREAMING_THINK_REGEX);
      if (streamingMatch) {
        reasoningText = streamingMatch[1].trim();
        isReasoningStreaming = true;
      }
    }
  }

  if (reasoningText) {
    parts.push({
      kind: "thought",
      id: `${message.id}-legacy-thought`,
      text: reasoningText,
      state: isReasoningStreaming ? "streaming" : "done",
      durationSec: message.reasoningDuration,
    });
  }

  // 2. Legacy embedded <file path="...">...</file> tags
  const extractedFileWrites: WriteFileToolPart[] = [];
  if (rawContent) {
    FILES_TAG_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    let fileIdx = 0;
    while ((match = FILES_TAG_REGEX.exec(rawContent)) !== null) {
      const filePath = match[1].trim();
      const body = match[2] ?? "";
      if (isValidProjectFilePath(filePath)) {
        const lineCount = body.trim().length === 0 ? 0 : body.trim().split("\n").length;
        extractedFileWrites.push({
          kind: "write",
          id: `${message.id}-legacy-file-${fileIdx++}`,
          toolName: "writeFile",
          path: filePath,
          added: lineCount,
          removed: 0,
          hasStats: true,
          state: "output-available",
        });
      }
    }
  }

  // 3. Cleaned conversational text
  const cleanedText = cleanExplanationText(rawContent, isStreaming);
  if (cleanedText) {
    parts.push({
      kind: "text",
      id: `${message.id}-legacy-text`,
      text: cleanedText,
      state: isStreaming ? "streaming" : "done",
    });
  }

  if (extractedFileWrites.length > 0) {
    parts.push(...extractedFileWrites);
  } else if (Array.isArray(message.changedFiles) && message.changedFiles.length > 0) {
    message.changedFiles.forEach((filePath, idx) => {
      if (typeof filePath === "string" && filePath.trim()) {
        parts.push({
          kind: "write",
          id: `${message.id}-changed-${idx}`,
          toolName: "writeFile",
          path: filePath.trim(),
          added: 0,
          removed: 0,
          hasStats: false,
          state: "output-available",
        });
      }
    });
  }

  if (parts.length === 0 && isStreaming) {
    parts.push({
      kind: "thought",
      id: `${message.id}-initial-thinking`,
      text: "",
      state: "streaming",
    });
  }

  return parts;
}

/**
 * Pure adapter converting any `ChatMessage` (ordered timeline parts, legacy
 * `traceSteps`, or raw `<file>`/`<think>` plain text) into canonical `MessagePart[]`.
 * Never throws on malformed or unrecognized messages or tools.
 */
export function adaptChatMessageToParts(
  message: ChatMessage | null | undefined,
  options?: AdaptMessageOptions,
): MessagePart[] {
  if (!message || typeof message !== "object") {
    return [];
  }

  const isStreaming = Boolean(options?.isStreaming);

  if (message.traceSuperseded || message.streamEnd?.reason === "superseded") {
    return [];
  }

  if (Array.isArray(message.parts) && message.parts.length > 0) {
    const adapted = adaptTimelineParts(message.parts, isStreaming);
    if (adapted.length > 0) {
      return adapted;
    }
  }

  if (Array.isArray(message.traceSteps) && message.traceSteps.length > 0) {
    return adaptTraceStepsFallback(message, isStreaming);
  }

  return adaptLegacyPlainTextMessage(message, isStreaming);
}

/**
 * Extracts only the human-readable conversational explanation text for Copy.
 * Never includes file read/write lists or reasoning traces.
 */
export function extractPlainTextForCopy(parts: MessagePart[]): string {
  const textBlocks: string[] = [];
  for (const part of parts) {
    if (part.kind === "text" && part.text.trim()) {
      textBlocks.push(part.text.trim());
    }
  }
  return textBlocks.join("\n\n");
}
