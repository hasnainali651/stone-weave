import type { StreamEndReason } from "./agent-events";
import type { AskUserSetState } from "./ask-user";

export type ToolPartState =
  | "input-streaming"
  | "input-available"
  | "output-available"
  | "output-error";

export interface TextMessagePart {
  kind: "text";
  id: string;
  text: string;
  state: "streaming" | "done";
}

export interface ThoughtMessagePart {
  kind: "thought";
  id: string;
  text: string;
  state: "streaming" | "done";
  durationSec?: number;
  titleOverride?: string;
  endReason?: StreamEndReason;
  errorMessage?: string;
}

export interface ReadFileToolPart {
  kind: "read";
  id: string;
  toolName: string;
  path?: string;
  startLine?: number;
  endLine?: number;
  state: ToolPartState;
  errorText?: string;
}

export interface WriteFileToolPart {
  kind: "write";
  id: string;
  toolName: string;
  path?: string;
  added: number;
  removed: number;
  hasStats: boolean;
  isDelete?: boolean;
  state: ToolPartState;
  errorText?: string;
}

export interface UnknownToolPart {
  kind: "unknown-tool";
  id: string;
  toolName: string;
  path?: string;
  output?: string;
  state: ToolPartState;
  errorText?: string;
}

export interface StepStartPart {
  kind: "step-start";
  id: string;
}

export interface AskUserMessagePart {
  kind: "ask-user";
  id: string;
  setId: string;
  status: AskUserSetState;
}

export type MessagePart =
  | TextMessagePart
  | ThoughtMessagePart
  | ReadFileToolPart
  | WriteFileToolPart
  | UnknownToolPart
  | StepStartPart
  | AskUserMessagePart;

export interface ReadGroupRow {
  id: string;
  path?: string;
  startLine?: number;
  endLine?: number;
  state: ToolPartState;
  errorText?: string;
}

export interface WriteGroupRow {
  id: string;
  path?: string;
  added: number;
  removed: number;
  hasStats: boolean;
  isDelete?: boolean;
  state: ToolPartState;
  errorText?: string;
}

export interface TextDisplayBlock {
  kind: "text";
  id: string;
  text: string;
  isLive: boolean;
}

export interface ThoughtDisplayBlock {
  kind: "thought";
  id: string;
  text: string;
  state: "streaming" | "done";
  durationSec?: number;
  titleOverride?: string;
  endReason?: StreamEndReason;
  errorMessage?: string;
  isLive: boolean;
}

export interface ReadGroupDisplayBlock {
  kind: "read-group";
  id: string;
  label: "Reading files";
  rows: ReadGroupRow[];
  isLive: boolean;
}

export interface WriteGroupDisplayBlock {
  kind: "write-group";
  id: string;
  label: "Writing files";
  rows: WriteGroupRow[];
  isLive: boolean;
}

export interface UnknownToolDisplayBlock {
  kind: "unknown-tool";
  id: string;
  toolName: string;
  path?: string;
  output?: string;
  state: ToolPartState;
  errorText?: string;
  isLive: boolean;
}

export interface AskUserDisplayBlock {
  kind: "ask-user";
  id: string;
  setId: string;
  status: AskUserSetState;
  isLive: boolean;
}

export type DisplayBlock =
  | TextDisplayBlock
  | ThoughtDisplayBlock
  | ReadGroupDisplayBlock
  | WriteGroupDisplayBlock
  | UnknownToolDisplayBlock
  | AskUserDisplayBlock;
