import type {
  DisplayBlock,
  MessagePart,
  ReadGroupRow,
  ToolPartState,
  WriteGroupRow,
} from "../../types/message-parts";

function mergeToolState(
  prev: ToolPartState,
  next: ToolPartState,
): ToolPartState {
  if (
    prev === "input-streaming" ||
    prev === "input-available" ||
    next === "input-streaming" ||
    next === "input-available"
  ) {
    if (next === "input-available" || prev === "input-available") {
      return "input-available";
    }
    return "input-streaming";
  }
  if (next === "output-error") {
    return "output-error";
  }
  return next;
}

/**
 * Pure view-model function: converts an ordered list of MessageParts into
 * DisplayBlocks according to Section 5 of MESSAGE_UI_DESIGN_GUIDE.md.
 *
 * - Pure: no DOM access, no fetching, no mutation of input parts.
 * - Preserves arrival order (never reorders or hoists parts).
 * - Only the final block is marked `isLive: true` when `isStreaming` is true.
 */
export function groupPartsToBlocks(
  parts: readonly MessagePart[],
  isStreaming = false,
): DisplayBlock[] {
  if (!Array.isArray(parts) || parts.length === 0) {
    return [];
  }

  const blocks: DisplayBlock[] = [];
  let groupOpen = false;
  let readRowIndexByKey = new Map<string, number>();
  let writeRowIndexByPath = new Map<string, number>();

  const closeActiveGroup = () => {
    groupOpen = false;
    readRowIndexByKey = new Map();
    writeRowIndexByPath = new Map();
  };

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part || typeof part !== "object") continue;

    if (part.kind === "step-start") {
      closeActiveGroup();
      continue;
    }

    if (part.kind === "ask-user") {
      closeActiveGroup();
      blocks.push({
        kind: "ask-user",
        id: `ask-${part.id}`,
        setId: part.setId,
        status: part.status,
        isLive: false,
      });
      continue;
    }

    if (part.kind === "text") {
      closeActiveGroup();
      const prev = blocks[blocks.length - 1];
      if (prev && prev.kind === "text") {
        const separator =
          prev.text &&
          part.text &&
          !prev.text.endsWith("\n") &&
          !part.text.startsWith("\n")
            ? ""
            : "";
        blocks[blocks.length - 1] = {
          ...prev,
          text: `${prev.text}${separator}${part.text}`,
        };
      } else {
        blocks.push({
          kind: "text",
          id: `text-${part.id}`,
          text: part.text,
          isLive: false,
        });
      }
      continue;
    }

    if (part.kind === "thought") {
      closeActiveGroup();
      blocks.push({
        kind: "thought",
        id: `thought-${part.id}`,
        text: part.text,
        state: part.state,
        durationSec: part.durationSec,
        titleOverride: part.titleOverride,
        endReason: part.endReason,
        errorMessage: part.errorMessage,
        isLive: false,
      });
      continue;
    }

    if (part.kind === "unknown-tool") {
      closeActiveGroup();
      blocks.push({
        kind: "unknown-tool",
        id: `unknown-${part.id}`,
        toolName: part.toolName,
        path: part.path,
        output: part.output,
        state: part.state,
        errorText: part.errorText,
        isLive: false,
      });
      continue;
    }

    if (part.kind === "read") {
      const prev = blocks[blocks.length - 1];
      const nextRow: ReadGroupRow = {
        id: part.id,
        path: part.path,
        startLine: part.startLine,
        endLine: part.endLine,
        state: part.state,
        errorText: part.errorText,
      };

      const dedupKey = part.path
        ? `${part.path}::${part.startLine ?? ""}::${part.endLine ?? ""}`
        : `__unnamed__::${part.id}`;

      if (groupOpen && prev && prev.kind === "read-group") {
        const existingIdx = readRowIndexByKey.get(dedupKey);
        if (existingIdx !== undefined) {
          const existing = prev.rows[existingIdx];
          const updatedRows = [...prev.rows];
          updatedRows[existingIdx] = {
            ...existing,
            state: mergeToolState(existing.state, nextRow.state),
            errorText: nextRow.errorText ?? existing.errorText,
          };
          blocks[blocks.length - 1] = {
            ...prev,
            rows: updatedRows,
          };
        } else {
          readRowIndexByKey.set(dedupKey, prev.rows.length);
          blocks[blocks.length - 1] = {
            ...prev,
            rows: [...prev.rows, nextRow],
          };
        }
      } else {
        closeActiveGroup();
        groupOpen = true;
        readRowIndexByKey.set(dedupKey, 0);
        blocks.push({
          kind: "read-group",
          id: `read-group-${part.id}`,
          label: "Reading files",
          rows: [nextRow],
          isLive: false,
        });
      }
      continue;
    }

    if (part.kind === "write") {
      const prev = blocks[blocks.length - 1];
      const nextRow: WriteGroupRow = {
        id: part.id,
        path: part.path,
        added: part.added,
        removed: part.removed,
        hasStats: part.hasStats,
        isDelete: part.isDelete,
        state: part.state,
        errorText: part.errorText,
      };

      const dedupKey = part.path ? part.path : `__unnamed__::${part.id}`;

      if (groupOpen && prev && prev.kind === "write-group") {
        const existingIdx = writeRowIndexByPath.get(dedupKey);
        if (existingIdx !== undefined) {
          const existing = prev.rows[existingIdx];
          const updatedRows = [...prev.rows];
          updatedRows[existingIdx] = {
            ...existing,
            added: existing.added + nextRow.added,
            removed: existing.removed + nextRow.removed,
            hasStats: existing.hasStats || nextRow.hasStats,
            isDelete: nextRow.isDelete,
            state: mergeToolState(existing.state, nextRow.state),
            errorText: nextRow.errorText ?? existing.errorText,
          };
          blocks[blocks.length - 1] = {
            ...prev,
            rows: updatedRows,
          };
        } else {
          writeRowIndexByPath.set(dedupKey, prev.rows.length);
          blocks[blocks.length - 1] = {
            ...prev,
            rows: [...prev.rows, nextRow],
          };
        }
      } else {
        closeActiveGroup();
        groupOpen = true;
        writeRowIndexByPath.set(dedupKey, 0);
        blocks.push({
          kind: "write-group",
          id: `write-group-${part.id}`,
          label: "Writing files",
          rows: [nextRow],
          isLive: false,
        });
      }
    }
  }

  // Only the final block is live while streaming; earlier blocks are finalized.
  const lastIdx = blocks.length - 1;
  return blocks.map((block, idx) => {
    const isLive = Boolean(isStreaming) && idx === lastIdx;
    if (block.kind === "thought") {
      return {
        ...block,
        state: isLive && block.state === "streaming" ? "streaming" : "done",
        isLive,
      };
    }
    return {
      ...block,
      isLive,
    };
  });
}

/**
 * Value equality check for DisplayBlock so memoized finished blocks skip
 * re-rendering when new streaming chunks produce fresh block objects.
 */
export function areDisplayBlocksEqual(
  a: DisplayBlock,
  b: DisplayBlock,
): boolean {
  if (a === b) return true;
  if (a.kind !== b.kind || a.id !== b.id || a.isLive !== b.isLive) {
    return false;
  }

  if (a.kind === "text" && b.kind === "text") {
    return a.text === b.text;
  }

  if (a.kind === "thought" && b.kind === "thought") {
    return (
      a.text === b.text &&
      a.state === b.state &&
      a.durationSec === b.durationSec &&
      a.titleOverride === b.titleOverride &&
      a.endReason === b.endReason &&
      a.errorMessage === b.errorMessage
    );
  }

  if (a.kind === "unknown-tool" && b.kind === "unknown-tool") {
    return (
      a.toolName === b.toolName &&
      a.path === b.path &&
      a.output === b.output &&
      a.state === b.state &&
      a.errorText === b.errorText
    );
  }

  if (a.kind === "ask-user" && b.kind === "ask-user") {
    return a.setId === b.setId && a.status === b.status;
  }

  if (a.kind === "read-group" && b.kind === "read-group") {
    if (a.rows.length !== b.rows.length) return false;
    for (let i = 0; i < a.rows.length; i++) {
      const ra = a.rows[i];
      const rb = b.rows[i];
      if (
        ra.id !== rb.id ||
        ra.path !== rb.path ||
        ra.startLine !== rb.startLine ||
        ra.endLine !== rb.endLine ||
        ra.state !== rb.state ||
        ra.errorText !== rb.errorText
      ) {
        return false;
      }
    }
    return true;
  }

  if (a.kind === "write-group" && b.kind === "write-group") {
    if (a.rows.length !== b.rows.length) return false;
    for (let i = 0; i < a.rows.length; i++) {
      const wa = a.rows[i];
      const wb = b.rows[i];
      if (
        wa.id !== wb.id ||
        wa.path !== wb.path ||
        wa.added !== wb.added ||
        wa.removed !== wb.removed ||
        wa.hasStats !== wb.hasStats ||
        wa.isDelete !== wb.isDelete ||
        wa.state !== wb.state ||
        wa.errorText !== wb.errorText
      ) {
        return false;
      }
    }
    return true;
  }

  return false;
}
