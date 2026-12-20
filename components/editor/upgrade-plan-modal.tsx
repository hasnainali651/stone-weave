"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Download, Sparkles, Zap, ArrowRight } from "@/components/icons";
import { useRouter } from "next/navigation";

export interface UpgradePlanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
}

const PLAN_BENEFITS = [
  {
    title: "Access to Premium AI Models",
    desc: "Generate with Claude Sonnet 5.5, Claude Opus 5.5, and all normal models.",
  },
  {
    title: "Higher Monthly Usage Limits",
    desc: "Unlock 6x Free (Starter), 5x Starter (Pro), or 3x Pro (Advanced) monthly limits.",
  },
  {
    title: "Expanded Project Limits",
    desc: "Build and maintain up to 6 projects on Pro or 12 on Advanced.",
  },
  {
    title: "Full Source Code Ownership",
    desc: "Use Ask, Plan, and Agent modes with instant ZIP source export.",
  },
];

export function UpgradePlanModal({
  open,
  onOpenChange,
  title = "Upgrade Your Plan",
  description = "Unlock all AI models, higher monthly usage limits, and more active projects.",
}: UpgradePlanModalProps) {
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-border bg-card">
        {/* Glowing Top Banner */}
        <div className="relative overflow-hidden bg-gradient-to-b from-primary/15 via-primary/5 to-transparent px-6 pt-6 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary/20 border border-primary/30 text-primary shadow-inner">
              <Download className="size-5" />
            </div>
            <Badge
              variant="outline"
              className="border-primary/40 bg-primary/10 text-primary gap-1 px-2.5 py-0.5 text-xs"
            >
              <Sparkles className="size-3" />
              Paid Plans
            </Badge>
          </div>

          <DialogHeader className="mt-4 text-left">
            <DialogTitle className="text-xl font-bold tracking-tight">
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              {description}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Benefits list */}
        <div className="px-6 py-2 space-y-2.5">
          <p className="text-xs font-medium text-foreground">
            What you unlock with a paid plan:
          </p>
          <div className="grid gap-2">
            {PLAN_BENEFITS.map((benefit, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 rounded-lg border border-border/50 bg-secondary/30 p-2.5 transition-colors hover:bg-secondary/50"
              >
                <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500 mt-0.5">
                  <Check className="size-3" />
                </div>
                <div className="flex flex-col gap-0.5 text-xs">
                  <span className="font-semibold text-foreground">
                    {benefit.title}
                  </span>
                  <span className="text-[11px] text-muted-foreground leading-tight">
                    {benefit.desc}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col gap-2 p-6 pt-3 bg-muted/20 border-t border-border mt-2">
          <Button
            size="default"
            className="w-full gap-2 text-sm font-semibold shadow-md cursor-pointer"
            onClick={() => {
              onOpenChange(false);
              router.push("/pricing");
            }}
          >
            <Zap className="size-4 fill-current" />
            View Plans
            <ArrowRight className="size-4 ml-auto" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Maybe later
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
