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

const PRO_BENEFITS = [
  {
    title: "Full ZIP Source Code Export",
    desc: "Download complete project files anytime for local development or deployment.",
  },
  {
    title: "Access to Top-Tier AI Models",
    desc: "Generate with Claude 3.7 Sonnet, GPT-4o, and Gemini with higher quality code.",
  },
  {
    title: "Expanded Project Limits",
    desc: "Build and maintain multiple applications without hitting project caps.",
  },
  {
    title: "Higher Monthly AI Credits",
    desc: "Keep iterating without interruptions or daily limits.",
  },
];

export function UpgradePlanModal({
  open,
  onOpenChange,
  title = "Export Requires Pro Plan",
  description = "Downloading project source code as a ZIP is an exclusive feature for Pro and Enterprise subscribers.",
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
              Pro Feature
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
            What you unlock with Pro:
          </p>
          <div className="grid gap-2">
            {PRO_BENEFITS.map((benefit, i) => (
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
            Upgrade to Pro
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
