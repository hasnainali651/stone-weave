"use client";

import React, { useCallback, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight } from "@/components/icons";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Trace } from "@/components/ui/trace";
import {
  buildFileDeepLinkHref,
  formatLineRangeDisplay,
  type FileLineRange,
} from "@/lib/editor/file-deep-link";
import { resolveSafeProjectPath } from "@/lib/editor/path-safety";
import { cn } from "@/lib/utils";
import type {
  ReadGroupDisplayBlock,
  ReadGroupRow,
  WriteGroupDisplayBlock,
  WriteGroupRow,
} from "@/types/message-parts";

export const DEFAULT_COLLAPSE_THRESHOLD = 5;

export interface FileActivityGroupProps {
  block: ReadGroupDisplayBlock | WriteGroupDisplayBlock;
  files?: Record<string, string>;
  onOpenFile?: (path: string, range?: FileLineRange) => void;
  collapseThreshold?: number;
  className?: string;
}

function splitMiddlePath(filePath: string): { dir: string; file: string } {
  const lastSlash = filePath.lastIndexOf("/");
  if (lastSlash === -1) {
    return { dir: "", file: filePath };
  }
  return {
    dir: filePath.slice(0, lastSlash + 1),
    file: filePath.slice(lastSlash + 1),
  };
}

function MiddleTruncatedPath({
  path,
  className,
}: {
  path: string;
  className?: string;
}) {
  const { dir, file } = splitMiddlePath(path);
  return (
    <span className={cn("flex min-w-0 flex-1 items-baseline font-mono text-[12px]", className)}>
      {dir ? (
        <span className="min-w-0 truncate text-muted-foreground/85">{dir}</span>
      ) : null}
      <span className="shrink-0 font-medium">{file}</span>
    </span>
  );
}

function buildAccessibleRowLabel(
  variant: "read" | "write",
  path: string,
  rangeLabel: string | null,
  writeRow?: WriteGroupRow,
): string {
  if (variant === "read") {
    return rangeLabel ? `Open ${path} ${rangeLabel}` : `Open ${path}`;
  }
  if (writeRow?.hasStats) {
    return `Open ${path}, +${writeRow.added} -${writeRow.removed}`;
  }
  return `Open ${path}`;
}

interface FileActivityRowProps {
  variant: "read" | "write";
  row: ReadGroupRow | WriteGroupRow;
  files?: Record<string, string>;
  onOpenFile?: (path: string, range?: FileLineRange) => void;
}

const FileActivityRow = React.memo(function FileActivityRow({
  variant,
  row,
  files,
  onOpenFile,
}: FileActivityRowProps) {
  const isStreaming =
    row.state === "input-streaming" || row.state === "input-available";

  const safePathInfo = useMemo(
    () => resolveSafeProjectPath(row.path, files),
    [files, row.path],
  );

  const readStartLine =
    variant === "read" ? (row as ReadGroupRow).startLine : undefined;
  const readEndLine =
    variant === "read" ? (row as ReadGroupRow).endLine : undefined;
  const writeRow = variant === "write" ? (row as WriteGroupRow) : null;

  const range: FileLineRange | undefined = useMemo(() => {
    if (!readStartLine) return undefined;
    return { startLine: readStartLine, endLine: readEndLine };
  }, [readEndLine, readStartLine]);

  const rangeLabel = useMemo(() => formatLineRangeDisplay(range), [range]);
  const pathname = usePathname() ?? "";

  const href = useMemo(() => {
    if (!safePathInfo.valid || !safePathInfo.normalizedPath) return "#";
    return buildFileDeepLinkHref(
      {
        path: safePathInfo.normalizedPath,
        startLine: range?.startLine,
        endLine: range?.endLine,
      },
      "",
      pathname,
    );
  }, [pathname, range?.endLine, range?.startLine, safePathInfo.normalizedPath, safePathInfo.valid]);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (!safePathInfo.valid || !safePathInfo.normalizedPath) {
        e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      if (typeof window !== "undefined") {
        const nextUrl = buildFileDeepLinkHref(
          {
            path: safePathInfo.normalizedPath,
            startLine: range?.startLine,
            endLine: range?.endLine,
          },
          window.location.search,
          window.location.pathname,
        );
        if (nextUrl !== "#") {
          try {
            window.history.pushState(null, "", nextUrl);
          } catch {
            // Ignore pushState errors in restricted frames/test envs
          }
        }
      }
      onOpenFile?.(safePathInfo.normalizedPath, range);
    },
    [onOpenFile, range, safePathInfo.normalizedPath, safePathInfo.valid],
  );

  // 1. Streaming without path yet -> skeleton row with fixed height
  if (!row.path && row.state === "input-streaming") {
    return (
      <div
        data-slot="file-activity-skeleton"
        className="flex min-h-8 w-full items-center justify-between gap-3 px-3 py-1.5"
        aria-label="Loading file path"
      >
        <Skeleton className="h-3.5 w-44 max-w-[65%]" />
        <Skeleton className="h-3.5 w-12 shrink-0" />
      </div>
    );
  }

  // 2. Tool error state -> muted non-link row with short error label
  if (row.state === "output-error") {
    return (
      <div
        data-slot="file-activity-error"
        className="flex min-h-8 w-full items-center justify-between gap-3 px-3 py-1.5 text-muted-foreground/80"
        title={row.errorText || "Tool error"}
      >
        {row.path ? (
          <MiddleTruncatedPath path={row.path} className="text-muted-foreground/80" />
        ) : (
          <span className="font-mono text-[12px] text-muted-foreground/80">
            Unknown file
          </span>
        )}
        <span className="shrink-0 font-mono text-[11px] text-destructive/90">
          Error
        </span>
      </div>
    );
  }

  // 3. Unsafe / invalid path -> never link
  if (!safePathInfo.valid || !safePathInfo.normalizedPath) {
    return (
      <div
        data-slot="file-activity-invalid"
        className="flex min-h-8 w-full items-center justify-between gap-3 px-3 py-1.5 text-muted-foreground/70"
      >
        <span className="truncate font-mono text-[12px]">
          {row.path || "Invalid path"}
        </span>
        <span className="shrink-0 font-mono text-[11px]">Blocked</span>
      </div>
    );
  }

  const normalizedPath = safePathInfo.normalizedPath;
  const missingFromWorkspace =
    files !== undefined && !isStreaming && safePathInfo.existsInProject === false;

  const metadataEl =
    variant === "read" ? (
      <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
        {isStreaming && !rangeLabel ? "…" : rangeLabel}
      </span>
    ) : (
      <span className="shrink-0 font-mono text-[11px] tabular-nums flex items-center gap-1.5">
        {isStreaming && !writeRow?.hasStats ? (
          <span className="text-muted-foreground">…</span>
        ) : writeRow?.hasStats ? (
          <>
            <span className="text-diff-added">+{writeRow.added}</span>
            <span className="text-diff-removed">-{writeRow.removed}</span>
          </>
        ) : null}
      </span>
    );

  // 4. File deleted later / no longer exists in workspace -> disabled row with tooltip
  if (missingFromWorkspace) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            data-slot="file-activity-missing"
            aria-disabled="true"
            tabIndex={0}
            className="flex min-h-8 w-full cursor-not-allowed items-center justify-between gap-3 px-3 py-1.5 opacity-60 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60"
          >
            <MiddleTruncatedPath
              path={normalizedPath}
              className="line-through text-muted-foreground"
            />
            {metadataEl}
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p>File no longer exists in workspace</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  // 5. Normal link (including binary/unknown files)
  return (
    <a
      data-slot="file-activity-link"
      href={href}
      onClick={handleClick}
      aria-label={buildAccessibleRowLabel(
        variant,
        normalizedPath,
        rangeLabel,
        writeRow ?? undefined,
      )}
      className="group/file-link flex min-h-8 w-full items-center justify-between gap-3 px-3 py-1.5 text-left transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60"
    >
      <MiddleTruncatedPath
        path={normalizedPath}
        className="text-foreground/85 group-hover/file-link:text-primary group-hover/file-link:underline underline-offset-2"
      />
      {metadataEl}
    </a>
  );
});

/**
 * Grouped "Reading files" or "Writing files" component built on shadcn Trace &
 * Collapsible primitives. Preserves arrival order and supports live shimmer,
 * skeleton rows, tool error rows, deleted-file tooltips, and "+N more" expansion.
 */
export const FileActivityGroup = React.memo(function FileActivityGroup({
  block,
  files,
  onOpenFile,
  collapseThreshold = DEFAULT_COLLAPSE_THRESHOLD,
  className,
}: FileActivityGroupProps) {
  const [open, setOpen] = useState(true);
  const [expandedAll, setExpandedAll] = useState(false);

  const variant = block.kind === "read-group" ? "read" : "write";
  const isRunning =
    block.isLive &&
    block.rows.some(
      (r) => r.state === "input-streaming" || r.state === "input-available",
    );
  const isHeaderShimming = block.isLive || isRunning;
  const hasError = block.rows.some((r) => r.state === "output-error");

  const totalCount = block.rows.length;
  const shouldCollapse = !expandedAll && totalCount > collapseThreshold;
  const visibleRows = shouldCollapse
    ? block.rows.slice(0, collapseThreshold)
    : block.rows;
  const hiddenCount = totalCount - visibleRows.length;

  return (
    <Trace className={cn("w-full min-w-0", className)}>
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        data-slot="file-activity-group"
        data-variant={variant}
        data-live={isHeaderShimming ? "true" : "false"}
        className={cn(
          "w-full rounded-lg border border-border/60 bg-muted/20 text-xs overflow-hidden",
          hasError && "border-destructive/40",
        )}
      >
        <CollapsibleTrigger
          type="button"
          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer hover:bg-muted/35 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {open ? (
              <ChevronDown className="size-3.5 text-muted-foreground shrink-0" />
            ) : (
              <ChevronRight className="size-3.5 text-muted-foreground shrink-0" />
            )}
            <span
              className={cn(
                "text-[13px] truncate font-medium",
                isHeaderShimming
                  ? "text-foreground shimmer motion-reduce:shimmer-none"
                  : "text-foreground/90",
                hasError && !isHeaderShimming && "text-destructive",
              )}
            >
              {block.label}
            </span>
          </span>
          <span className="text-[11px] text-muted-foreground/70 tabular-nums shrink-0">
            {totalCount} {totalCount === 1 ? "file" : "files"}
          </span>
        </CollapsibleTrigger>

        <CollapsibleContent className="border-t border-border/40 divide-y divide-border/30">
          {visibleRows.map((row) => (
            <div key={row.id} className="animate-fade-in motion-reduce:animate-none">
              <FileActivityRow
                variant={variant}
                row={row}
                files={files}
                onOpenFile={onOpenFile}
              />
            </div>
          ))}

          {shouldCollapse && hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setExpandedAll(true)}
              className="flex min-h-8 w-full items-center px-3 py-1.5 text-left text-[11px] font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60"
            >
              +{hiddenCount} more
            </button>
          ) : expandedAll && totalCount > collapseThreshold ? (
            <button
              type="button"
              onClick={() => setExpandedAll(false)}
              className="flex min-h-8 w-full items-center px-3 py-1.5 text-left text-[11px] font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60"
            >
              Show fewer
            </button>
          ) : null}
        </CollapsibleContent>
      </Collapsible>
    </Trace>
  );
});
