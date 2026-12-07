"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ChatProps extends ComponentProps<"div"> {
  children: ReactNode;
}

export function Chat({ className, children, ...props }: ChatProps) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)} {...props}>
      {children}
    </div>
  );
}

export interface ChatMessagesProps extends ComponentProps<"div"> {
  children: ReactNode;
}

export function ChatMessages({
  className,
  children,
  ...props
}: ChatMessagesProps) {
  return (
    <div
      className={cn("flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-5", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface ChatFooterProps extends ComponentProps<"div"> {
  children: ReactNode;
}

export function ChatFooter({ className, children, ...props }: ChatFooterProps) {
  return (
    <div className={cn("shrink-0 px-3 pb-3 pt-1.5", className)} {...props}>
      {children}
    </div>
  );
}
