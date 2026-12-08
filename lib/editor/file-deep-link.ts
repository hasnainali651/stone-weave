import { isValidProjectFilePath } from "./path-safety";

export interface FileLineRange {
  startLine?: number;
  endLine?: number;
}

export interface FileOpenTarget extends FileLineRange {
  path: string;
}

export function formatLineRangeQuery(range?: FileLineRange): string | null {
  if (!range?.startLine || !Number.isFinite(range.startLine) || range.startLine < 1) {
    return null;
  }
  const start = Math.floor(range.startLine);
  const end =
    range.endLine && Number.isFinite(range.endLine) && range.endLine >= start
      ? Math.floor(range.endLine)
      : start;
  return end === start ? `${start}` : `${start}-${end}`;
}

export function formatLineRangeDisplay(range?: FileLineRange): string | null {
  const formatted = formatLineRangeQuery(range);
  return formatted ? `#L${formatted}` : null;
}

/**
 * Builds a shareable URL query string (`?file=...&line=...`) for a project file.
 * Returns "#" if the path fails safety validation.
 */
export function buildFileDeepLinkHref(
  target: FileOpenTarget,
  currentSearch = "",
  currentPathname = "",
): string {
  const cleanPath = typeof target.path === "string" ? target.path.trim() : "";
  if (!isValidProjectFilePath(cleanPath)) {
    return "#";
  }

  const params = new URLSearchParams(
    currentSearch.startsWith("?") ? currentSearch.slice(1) : currentSearch,
  );
  params.set("file", cleanPath);

  const lineParam = formatLineRangeQuery(target);
  if (lineParam) {
    params.set("line", lineParam);
  } else {
    params.delete("line");
  }

  const query = params.toString();
  return `${currentPathname}?${query}`;
}

/**
 * Parses and validates `?file=...&line=...` from a URL search string.
 * Rejects any path failing `isValidProjectFilePath`.
 */
export function parseFileDeepLinkFromSearch(
  search: string,
): FileOpenTarget | null {
  if (!search) return null;
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const rawFile = params.get("file");
  if (!rawFile || !isValidProjectFilePath(rawFile)) {
    return null;
  }

  const rawLine = params.get("line");
  if (!rawLine) {
    return { path: rawFile.trim() };
  }

  const match = rawLine.trim().match(/^(\d+)(?:-(\d+))?$/);
  if (!match) {
    return { path: rawFile.trim() };
  }

  const startLine = Number.parseInt(match[1], 10);
  const endLine = match[2] ? Number.parseInt(match[2], 10) : startLine;
  if (!Number.isFinite(startLine) || startLine < 1) {
    return { path: rawFile.trim() };
  }

  return {
    path: rawFile.trim(),
    startLine,
    endLine: Number.isFinite(endLine) && endLine >= startLine ? endLine : startLine,
  };
}
