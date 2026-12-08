export type ToolDisplayKind = "read" | "write" | "unknown-tool";

const TOOL_KIND_LOOKUP: Record<string, ToolDisplayKind> = {
  readFile: "read",
  read_file: "read",
  view_file: "read",
  writeFile: "write",
  write_file: "write",
  editFile: "write",
  edit_file: "write",
  deleteFile: "write",
  delete_file: "write",
  renameFile: "write",
  rename_file: "write",
};

/**
 * Maps a raw tool name to its display group kind.
 * Unrecognized tools map to "unknown-tool" and never throw.
 */
export function resolveToolDisplayKind(toolName?: string | null): ToolDisplayKind {
  if (!toolName || typeof toolName !== "string") {
    return "unknown-tool";
  }
  const trimmed = toolName.trim();
  return TOOL_KIND_LOOKUP[trimmed] ?? "unknown-tool";
}

/**
 * Splits a trace step's `tool` label (e.g. "readFile src/App.tsx" or "listFiles")
 * into `{ toolName, path }`.
 */
export function parseToolLabel(rawTool?: string | null): {
  toolName: string;
  path?: string;
} {
  if (!rawTool || typeof rawTool !== "string") {
    return { toolName: "unknown" };
  }
  const trimmed = rawTool.trim();
  if (!trimmed) {
    return { toolName: "unknown" };
  }
  const spaceIdx = trimmed.indexOf(" ");
  if (spaceIdx === -1) {
    return { toolName: trimmed };
  }
  const toolName = trimmed.slice(0, spaceIdx).trim() || "unknown";
  const path = trimmed.slice(spaceIdx + 1).trim();
  return path ? { toolName, path } : { toolName };
}

export function isDeleteToolName(toolName?: string | null): boolean {
  if (!toolName) return false;
  const trimmed = toolName.trim();
  return trimmed === "deleteFile" || trimmed === "delete_file";
}
