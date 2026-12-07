"use client";

import type { ReactNode } from "react";
import { Play, CheckCircle2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PlanProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onExecute?: () => void;
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
}

export function Plan({
  title = "Plan",
  description,
  actionLabel = "Build This Plan",
  onExecute,
  disabled = false,
  children,
  className,
}: PlanProps) {
  return (
    <div
      className={cn(
        "mt-2 space-y-2 border-l-2 border-border/70 pl-3 text-xs",
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <CheckCircle2 className="size-3.5 shrink-0" />
        <span>{title}</span>
      </div>
      {description ? (
        <p className="text-[11px] text-muted-foreground">{description}</p>
      ) : null}
      {children}
      {onExecute ? (
        <div className="pt-1">
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={disabled}
            onClick={onExecute}
            className="h-7 gap-1.5 px-2.5 text-[11px] font-medium"
          >
            <Play className="size-3" />
            <span>{actionLabel}</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
