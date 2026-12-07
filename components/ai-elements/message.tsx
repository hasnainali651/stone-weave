"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Message as MessageRoot,
  MessageContent as MessageBody,
  MessageFooter,
  MessageAvatar,
  MessageHeader,
} from "@/components/ui/message";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { Streamdown } from "streamdown";

export interface MessageContextValue {
  from?: "user" | "assistant" | "system" | string;
}

const MessageContext = React.createContext<MessageContextValue>({});

export function useMessage() {
  return React.useContext(MessageContext);
}

export interface MessageProps
  extends React.ComponentPropsWithoutRef<typeof MessageRoot> {
  from?: "user" | "assistant" | "system" | string;
}

export function Message({
  from,
  align,
  className,
  children,
  ...props
}: MessageProps) {
  const computedAlign = align ?? (from === "user" ? "end" : "start");

  return (
    <MessageContext.Provider value={{ from }}>
      <MessageRoot align={computedAlign} className={className} {...props}>
        {children}
      </MessageRoot>
    </MessageContext.Provider>
  );
}

export interface MessageContentProps
  extends React.ComponentPropsWithoutRef<typeof MessageBody> {}

export function MessageContent({
  className,
  children,
  ...props
}: MessageContentProps) {
  const { from } = useMessage();
  const isUser = from === "user";

  return (
    <MessageBody className={className} {...props}>
      {isUser ? (
        <Bubble align="end" variant="muted">
          <BubbleContent>{children}</BubbleContent>
        </Bubble>
      ) : (
        children
      )}
    </MessageBody>
  );
}

export interface MessageActionsProps
  extends React.ComponentPropsWithoutRef<typeof MessageFooter> {}

export function MessageActions({
  className,
  children,
  ...props
}: MessageActionsProps) {
  return (
    <MessageFooter className={className} {...props}>
      {children}
    </MessageFooter>
  );
}

export interface MessageActionProps
  extends Omit<React.ComponentPropsWithoutRef<typeof Button>, "size" | "variant"> {
  label: string;
  size?: React.ComponentPropsWithoutRef<typeof Button>["size"];
  variant?: React.ComponentPropsWithoutRef<typeof Button>["variant"];
}

export function MessageAction({
  label,
  children,
  className,
  variant = "ghost",
  size = "icon-sm",
  ...props
}: MessageActionProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant={variant}
          size={size}
          aria-label={label}
          className={className}
          {...props}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}

export interface MessageResponseProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

export function MessageResponse({
  className,
  children,
  ...props
}: MessageResponseProps) {
  return (
    <div
      className={cn("prose dark:prose-invert max-w-none text-sm leading-relaxed", className)}
      {...props}
    >
      {typeof children === "string" ? (
        <Streamdown>{children}</Streamdown>
      ) : (
        children
      )}
    </div>
  );
}

interface MessageBranchContextValue {
  currentBranch: number;
  totalBranches: number;
  setBranch: (branch: number) => void;
  goToPrevious: () => void;
  goToNext: () => void;
}

const MessageBranchContext = React.createContext<MessageBranchContextValue | null>(null);

export function useMessageBranch() {
  const context = React.useContext(MessageBranchContext);
  if (!context) {
    throw new Error("useMessageBranch must be used within a MessageBranch");
  }
  return context;
}

export interface MessageBranchProps
  extends React.HTMLAttributes<HTMLDivElement> {
  defaultBranch?: number;
  branch?: number;
  onBranchChange?: (branch: number) => void;
  children?: React.ReactNode;
}

export function MessageBranch({
  defaultBranch = 0,
  branch: controlledBranch,
  onBranchChange,
  className,
  children,
  ...props
}: MessageBranchProps) {
  const [uncontrolledBranch, setUncontrolledBranch] = React.useState(defaultBranch);
  const isControlled = controlledBranch !== undefined;
  const currentBranch = isControlled ? controlledBranch : uncontrolledBranch;

  const [totalBranches, setTotalBranches] = React.useState(1);

  const setBranch = React.useCallback(
    (newBranch: number) => {
      const clamped = Math.max(0, Math.min(newBranch, totalBranches - 1));
      if (!isControlled) {
        setUncontrolledBranch(clamped);
      }
      onBranchChange?.(clamped);
    },
    [isControlled, totalBranches, onBranchChange]
  );

  const goToPrevious = React.useCallback(() => {
    setBranch(currentBranch - 1);
  }, [currentBranch, setBranch]);

  const goToNext = React.useCallback(() => {
    setBranch(currentBranch + 1);
  }, [currentBranch, setBranch]);

  return (
    <MessageBranchContext.Provider
      value={{
        currentBranch,
        totalBranches,
        setBranch,
        goToPrevious,
        goToNext,
      }}
    >
      <div data-slot="message-branch" className={cn("flex flex-col gap-2", className)} {...props}>
        {React.Children.map(children, (child) => {
          if (React.isValidElement(child) && child.type === MessageBranchContent) {
            return React.cloneElement(child as React.ReactElement<any>, {
              onTotalChange: setTotalBranches,
            });
          }
          return child;
        })}
      </div>
    </MessageBranchContext.Provider>
  );
}

export interface MessageBranchContentProps
  extends React.HTMLAttributes<HTMLDivElement> {
  onTotalChange?: (total: number) => void;
}

export function MessageBranchContent({
  className,
  children,
  onTotalChange,
  ...props
}: MessageBranchContentProps) {
  const { currentBranch } = useMessageBranch();
  const items = React.Children.toArray(children);

  React.useEffect(() => {
    if (items.length > 0) {
      onTotalChange?.(items.length);
    }
  }, [items.length, onTotalChange]);

  const activeChild = items[currentBranch] ?? items[0] ?? null;

  return (
    <div data-slot="message-branch-content" className={className} {...props}>
      {activeChild}
    </div>
  );
}

export interface MessageBranchItemProps
  extends React.HTMLAttributes<HTMLDivElement> {}

export function MessageBranchItem({
  className,
  children,
  ...props
}: MessageBranchItemProps) {
  return (
    <div data-slot="message-branch-item" className={className} {...props}>
      {children}
    </div>
  );
}

export interface MessageBranchSelectorProps
  extends React.HTMLAttributes<HTMLDivElement> {}

export function MessageBranchSelector({
  className,
  children,
  ...props
}: MessageBranchSelectorProps) {
  return (
    <div
      data-slot="message-branch-selector"
      className={cn("flex items-center gap-1 text-xs text-muted-foreground", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface MessageBranchPreviousProps
  extends Omit<React.ComponentPropsWithoutRef<typeof Button>, "size" | "variant"> {
  label?: string;
}

export function MessageBranchPrevious({
  label = "Previous response",
  className,
  children,
  ...props
}: MessageBranchPreviousProps) {
  const { currentBranch, goToPrevious } = useMessageBranch();
  const isDisabled = currentBranch <= 0;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          disabled={isDisabled}
          onClick={goToPrevious}
          className={cn("size-6 p-0", className)}
          {...props}
        >
          {children ?? <ChevronLeft className="size-3.5" />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}

export interface MessageBranchNextProps
  extends Omit<React.ComponentPropsWithoutRef<typeof Button>, "size" | "variant"> {
  label?: string;
}

export function MessageBranchNext({
  label = "Next response",
  className,
  children,
  ...props
}: MessageBranchNextProps) {
  const { currentBranch, totalBranches, goToNext } = useMessageBranch();
  const isDisabled = currentBranch >= totalBranches - 1;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          disabled={isDisabled}
          onClick={goToNext}
          className={cn("size-6 p-0", className)}
          {...props}
        >
          {children ?? <ChevronRight className="size-3.5" />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}

export interface MessageBranchPageProps
  extends React.HTMLAttributes<HTMLSpanElement> {}

export function MessageBranchPage({
  className,
  ...props
}: MessageBranchPageProps) {
  const { currentBranch, totalBranches } = useMessageBranch();

  return (
    <span
      data-slot="message-branch-page"
      className={cn("tabular-nums text-xs text-muted-foreground select-none px-1", className)}
      {...props}
    >
      {currentBranch + 1} of {totalBranches}
    </span>
  );
}

export interface MessageToolbarProps
  extends React.HTMLAttributes<HTMLDivElement> {}

export function MessageToolbar({
  className,
  children,
  ...props
}: MessageToolbarProps) {
  return (
    <div
      data-slot="message-toolbar"
      className={cn("flex items-center gap-1 text-xs text-muted-foreground", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export { MessageAvatar, MessageHeader };
