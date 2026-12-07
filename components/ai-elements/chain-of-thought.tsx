"use client";

import type { ComponentProps, ReactNode } from "react";
import { ChevronRight } from "@/components/icons";
import { Trace } from "@/components/ui/trace";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export type ChainOfThoughtProps = ComponentProps<typeof Collapsible> & {
  children: ReactNode;
};

export function ChainOfThought({
  className,
  children,
  defaultOpen = true,
  ...props
}: ChainOfThoughtProps) {
  return (
    <Collapsible
      defaultOpen={defaultOpen}
      className={cn("w-full space-y-1", className)}
      {...props}
    >
      {children}
    </Collapsible>
  );
}

export type ChainOfThoughtHeaderProps = ComponentProps<typeof CollapsibleTrigger> & {
  title?: string;
  description?: string;
};

export function ChainOfThoughtHeader({
  title = "Steps",
  description,
  className,
  children,
  ...props
}: ChainOfThoughtHeaderProps) {
  return (
    <CollapsibleTrigger
      className={cn(
        "group flex w-full items-center gap-1.5 py-0.5 text-left text-[11px] text-muted-foreground hover:text-foreground transition-colors",
        className,
      )}
      {...props}
    >
      <ChevronRight className="size-3 shrink-0 transition-transform duration-150 group-data-[state=open]:rotate-90" />
      <span>{children ?? title}</span>
      {description ? (
        <span className="ml-auto tabular-nums text-[11px] text-muted-foreground/80">
          {description}
        </span>
      ) : null}
    </CollapsibleTrigger>
  );
}

export type ChainOfThoughtContentProps = ComponentProps<typeof CollapsibleContent>;

export function ChainOfThoughtContent({
  className,
  children,
  ...props
}: ChainOfThoughtContentProps) {
  return (
    <CollapsibleContent className={cn("pl-1", className)} {...props}>
      <Trace className="space-y-0.5">{children}</Trace>
    </CollapsibleContent>
  );
}
