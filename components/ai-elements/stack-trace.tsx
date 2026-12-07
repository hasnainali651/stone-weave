"use client";

import type { ReactNode } from "react";
import { AlertTriangle } from "@/components/icons";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block";
import { cn } from "@/lib/utils";

export interface StackTraceProps {
  title?: string;
  trace: string;
  className?: string;
  actions?: ReactNode;
}

export function StackTrace({
  title = "Tool error details",
  trace,
  className,
  actions,
}: StackTraceProps) {
  const normalizedTrace = trace.trim();
  if (!normalizedTrace) return null;

  return (
    <CodeBlock
      className={cn(
        "mt-2 border border-destructive/30 bg-destructive/[0.03] text-xs",
        className,
      )}
    >
      <CodeBlockHeader className="h-8 px-3 border-b border-destructive/20">
        <CodeBlockTitle className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span>{title}</span>
        </CodeBlockTitle>
        <CodeBlockActions>
          {actions}
          <CodeBlockCopyButton value={normalizedTrace} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent className="max-h-48 overflow-auto p-3 text-xs leading-relaxed font-mono text-destructive/90">
        {normalizedTrace}
      </CodeBlockContent>
    </CodeBlock>
  );
}
