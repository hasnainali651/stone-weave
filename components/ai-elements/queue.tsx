"use client";

import { Check, Clock, Loader2, X } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface QueueItem {
  id: string;
  label: string;
  status: "pending" | "running" | "done" | "error";
  detail?: string;
}

export interface QueueProps {
  title?: string;
  items: QueueItem[];
  className?: string;
}

export function Queue({ title, items, className }: QueueProps) {
  if (items.length === 0) return null;

  return (
    <div className={cn("space-y-1 text-xs", className)}>
      {title ? (
        <div className="text-[11px] font-medium text-muted-foreground">
          {title}
        </div>
      ) : null}
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-1.5 py-0.5 text-[11px] text-muted-foreground"
          >
            {item.status === "running" ? (
              <Loader2 className="size-3 shrink-0 animate-spin motion-reduce:animate-none text-foreground" />
            ) : item.status === "done" ? (
              <Check className="size-3 shrink-0 text-muted-foreground" />
            ) : item.status === "error" ? (
              <X className="size-3 shrink-0 text-destructive" />
            ) : (
              <Clock className="size-2.5 shrink-0 text-muted-foreground/60" />
            )}
            <span
              className={cn(
                "truncate",
                item.status === "running" && "text-foreground",
                item.status === "error" && "text-destructive",
              )}
            >
              {item.label}
            </span>
            {item.detail ? (
              <span className="ml-auto shrink-0 text-[10px] text-muted-foreground/70">
                {item.detail}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
