"use client";

import type { ComponentProps, ReactNode } from "react";
import { CornerDownLeft } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PromptInputProps extends ComponentProps<"div"> {
  children: ReactNode;
}

export function PromptInput({ className, children, ...props }: PromptInputProps) {
  return (
    <div className={cn("relative flex flex-col w-full", className)} {...props}>
      {children}
    </div>
  );
}

export interface PromptInputSubmitProps {
  status: "idle" | "streaming" | "error";
  disabled?: boolean;
  onSend?: () => void;
  onStop?: () => void;
  className?: string;
}

export function PromptInputSubmit({
  status,
  disabled = false,
  onSend,
  onStop,
  className,
}: PromptInputSubmitProps) {
  const isStreaming = status === "streaming";

  if (isStreaming && onStop) {
    return (
      <Button
        type="button"
        size="icon-xs"
        variant="outline"
        onClick={onStop}
        aria-label="Stop generation"
        title="Stop generation"
        className={cn(
          "size-7 shrink-0 rounded-lg transition-all duration-150 ml-auto cursor-pointer",
          className,
        )}
      >
        <svg
          viewBox="0 0 12 12"
          fill="currentColor"
          aria-hidden="true"
          className="size-3"
        >
          <rect x="2" y="2" width="8" height="8" rx="1.5" />
        </svg>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="icon-xs"
      variant="ghost"
      onClick={onSend}
      disabled={disabled}
      aria-label="Send message"
      title="Send message"
      className={cn(
        "size-7 shrink-0 rounded-lg transition-all duration-150 shadow-xs ml-auto",
        !disabled
          ? "opacity-100 scale-100 cursor-pointer hover:bg-primary/90"
          : "opacity-30 scale-95",
        className,
      )}
    >
      <CornerDownLeft className="size-3.5" />
    </Button>
  );
}
