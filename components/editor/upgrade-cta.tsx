"use client";

import { Check, Link, Zap } from "@/components/icons";
import { Button } from "../ui/button";

export interface UpgradeCTAProps {
  reason: string;
  resetDays?: number;
}

const PAID_FEATURES = [
  "All AI models (Claude Sonnet 5.5, Claude Opus 5.5 & more)",
  "Up to $6 / $30 / $90 monthly AI usage budget",
  "Up to 3, 6, or 12 active projects by tier",
  "Ask, Plan, and Agent modes + full ZIP export",
] as const;

export function UpgradeCTA({ reason, resetDays }: UpgradeCTAProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex size-8 items-center justify-center rounded-full bg-primary/10">
          <Zap className="size-4 text-primary" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">Upgrade Your Plan</h3>
          <p className="text-xs text-muted-foreground">{reason}</p>
        </div>
      </div>

      <ul className="mb-4 space-y-1.5">
        {PAID_FEATURES.map((feature) => (
          <li key={feature} className="flex items-center gap-2 text-xs">
            <Check className="size-3 text-emerald-500" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <Button size="sm" className="w-full gap-1.5 text-xs" asChild>
        <Link href="/pricing">
          <Zap className="size-3" />
          View plans
        </Link>
      </Button>

      {resetDays !== undefined && resetDays > 0 && (
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Budget resets in {resetDays} day{resetDays !== 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}
