"use client";

import type { ReactNode } from "react";
import { AlertCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ConfirmationProps {
  title: string;
  description?: string;
  confirmLabel: string;
  onConfirm?: () => void;
  cancelLabel?: string;
  onCancel?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
}

export function Confirmation({
  title,
  description,
  confirmLabel,
  onConfirm,
  cancelLabel,
  onCancel,
  disabled = false,
  icon,
  className,
}: ConfirmationProps) {
  return (
    <div
      role="alert"
      className={cn(
        "mt-2 flex flex-col gap-2.5 rounded-xl border border-destructive/30 bg-destructive/[0.04] px-3.5 py-3 text-[13px] shadow-2xs",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0 text-destructive">
          {icon ?? <AlertCircle className="size-4" />}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-medium leading-snug text-foreground">{title}</p>
          {description ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        {cancelLabel && onCancel ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="h-7 px-2.5 text-xs"
          >
            {cancelLabel}
          </Button>
        ) : null}
        {onConfirm ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onConfirm}
            disabled={disabled}
            className="h-7 px-3 text-xs font-medium cursor-pointer"
          >
            {confirmLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
