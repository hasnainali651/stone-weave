"use client";

import React from "react";
import { AlertCircle, Zap } from "@/components/icons";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface BudgetExhaustedBannerProps {
  className?: string;
}

export function BudgetExhaustedBanner({ className }: BudgetExhaustedBannerProps) {
  return (
    <div
      className={cn(
        "mx-3 mb-2 flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive shadow-xs",
        className
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="size-4 shrink-0 text-destructive" />
        <div className="truncate">
          <span className="font-semibold">Budget Exhausted:</span>{" "}
          <span className="text-foreground/80">Upgrade your plan to continue.</span>
        </div>
      </div>

      <Button
        size="sm"
        variant="outline"
        asChild
        className="h-7 px-2.5 text-xs cursor-pointer border-destructive/40 text-foreground shrink-0"
      >
        <Link href="/pricing">
          <Zap className="size-3.5 text-amber-500" />
          <span>Upgrade Plan</span>
        </Link>
      </Button>
    </div>
  );
}