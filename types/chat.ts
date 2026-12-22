/**
 * types/chat.ts
 *
 * TypeScript interfaces for chat messages and sessions.
 * Chat messages represent the conversation between the user and AI
 * in the editor view. Each message can be linked to a project version.
 *
 * Used by: editor chat panel, chat API routes, worker chat endpoint
 */

/**
 * A single message in the chat conversation.
 * User messages contain the prompt, assistant messages contain
 * the AI's response (which may include generated code).
 *
 * @property id - Unique identifier for the message
 * @property role - Who sent the message: the user or the AI assistant
 * @property content - The text content of the message
 * @property timestamp - ISO 8601 timestamp of when the message was sent
 * @property versionNumber - The project version this message created (assistant messages only)
 * @property model - The AI model that generated this response (assistant messages only)
 * @property changedFiles - File paths that were created/modified in this generation (assistant messages only)
 */
/**
 * An image attached to a chat message for vision-capable AI models.
 * Images are stored as base64-encoded strings alongside their MIME type.
 *
 * @property base64 - Base64-encoded image data (no data URI prefix)
 * @property mediaType - MIME type (e.g., "image/png", "image/jpeg")
 * @property name - Optional original filename for display
 */
export interface ImageAttachment {
  base64: string;
  mediaType: string;
  name?: string;
}

import type { StreamEndReason } from "./agent-events";
import type { AskUserSetState } from "./ask-user";

export type ChatMode = "agent" | "plan" | "ask";

export interface ChatToolEvent {
  tool: "writeFile" | "deleteFile" | "readFile" | "listFiles" | string;
  path?: string;
  description?: string;
  status: "start" | "success" | "error";
  details?: string;
}

export interface AgentTraceStep {
  id: string;
  phase: "thinking" | "tool_use";
  tool?: string;
  text: string;
  startedAt: number;
  endedAt?: number;
  status?: "running" | "error" | "pending";
  titleOverride?: string;
  endReason?: StreamEndReason;
  errorMessage?: string;
}

export interface AgentStreamEndState {
  reason: StreamEndReason;
  message?: string;
  retryable: boolean;
}

export type ChatTimelinePart =
  | {
      id: string;
      type: "text";
      text: string;
      state: "streaming" | "done";
    }
  | {
      id: string;
      type: "thought";
      text: string;
      state: "streaming" | "done";
      startedAt?: number;
      durationSec?: number;
      titleOverride?: string;
      endReason?: StreamEndReason;
      errorMessage?: string;
    }
  | {
      id: string;
      type: "tool";
      tool: string;
      text: string;
      state:
        | "input-streaming"
        | "input-available"
        | "output-available"
        | "output-error";
      startedAt: number;
      endedAt?: number;
      endReason?: StreamEndReason;
      errorMessage?: string;
    }
  | {
      id: string;
      type: "step-start";
    }
  | {
      id: string;
      type: "ask-user";
      setId: string;
      status: AskUserSetState;
    };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  completedAt?: string;
  versionNumber?: number;
  model?: string;
  changedFiles?: string[];
  images?: ImageAttachment[];
  mode?: ChatMode;
  reasoning?: string;
  reasoningDuration?: number;
  suggestedNextActions?: string[];
  toolEvents?: ChatToolEvent[];
  traceSteps?: AgentTraceStep[];
  parts?: ChatTimelinePart[];
  streamEnd?: AgentStreamEndState;
  traceSuperseded?: boolean;
  feedback?: "like" | "dislike" | null;
}

/**
 * A complete chat session for a project.
 * Stores all messages exchanged in a project's editor view.
 * Persisted in KV as `chat:{projectId}`.
 *
 * @property projectId - The project this chat belongs to
 * @property messages - Ordered list of all chat messages
 * @property createdAt - ISO 8601 timestamp of session creation
 * @property updatedAt - ISO 8601 timestamp of last message
 */
export interface ChatSession {
  projectId: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}
