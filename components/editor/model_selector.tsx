"use client";

import React, { useState } from "react";
import { getModelById, ModelInfo, MODELS, LimestoneEffort, LIMESTONE_EFFORT_LABELS } from "@/lib/models";
import { canUseModelTier, type PlanId } from "@/lib/plans";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { Button } from "../ui/button";
import { cn } from "@/lib/utils";
import {
  Check,
  ChevronDown,
  Info,
  Lock,
} from "@/components/icons";
import Link from "next/link";
import { useAppSelector } from "@/lib/store/hooks";
import { selectSelectedEffort } from "@/lib/store/slices/editorSlice";
import {
  selectBudgetBalanceUsd,
  selectBudgetData,
  selectBudgetMonthlyBudgetUsd,
  selectBudgetPercentRemaining,
  selectBudgetPeriodEnd,
} from "@/lib/store/slices/budgetSlice";

export interface ModelSelectorProps {
  selectedModelId: string;
  onModelChange: (modelId: string) => void;
  onEffortChange?: (effort: LimestoneEffort) => void;
  disabled?: boolean;
  userPlan: PlanId;
}

function getUsageRingColor(percent: number): string {
  if (percent >= 60) return "stroke-emerald-500";
  if (percent >= 25) return "stroke-yellow-500";
  if (percent > 0) return "stroke-orange-500";
  return "stroke-muted-foreground/30";
}

function CircularProgress({
  percent,
  size = 18,
  strokeWidth = 2.5,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  const color = getUsageRingColor(percent);

  return (
    <svg width={size} height={size} className="transform -rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        className="stroke-muted-foreground/20"
        strokeWidth={strokeWidth}
        fill="transparent"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        className={cn("transition-all duration-300", color)}
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        fill="transparent"
      />
    </svg>
  );
}

function formatResetTime(periodEnd?: string): string {
  if (!periodEnd) return "6d 20h";
  const target = new Date(periodEnd);
  const now = new Date();
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  if (diffMs <= 0) return "6d 20h";
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor(
    (diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
  );
  return `${days}d ${hours}h`;
}

function calculateUsagePercent(
  balanceUsd: number,
  monthlyBudgetUsd: number,
  fallbackPercent: number,
): number {
  if (monthlyBudgetUsd > 0) {
    const raw = Math.max(0, Math.min(100, (balanceUsd / monthlyBudgetUsd) * 100));
    if (balanceUsd < monthlyBudgetUsd && raw > 99.99) {
      return 99.99;
    }
    return raw;
  }
  return Math.max(0, Math.min(100, fallbackPercent));
}

function formatUsagePercent(percent: number): string {
  if (percent >= 100) return "100%";
  if (percent <= 0) return "0%";
  if (percent > 99.9) return "99.9%";
  if (percent >= 10) return `${Number(percent.toFixed(1))}%`;
  if (percent >= 0.1) return `${Number(percent.toFixed(1))}%`;
  return "<0.1%";
}

export function ModelSelector({
  selectedModelId,
  onModelChange,
  onEffortChange,
  disabled = false,
  userPlan,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const budgetData = useAppSelector(selectBudgetData);
  const budgetBalanceUsd = useAppSelector(selectBudgetBalanceUsd);
  const budgetMonthlyUsd = useAppSelector(selectBudgetMonthlyBudgetUsd);
  const budgetPercent = useAppSelector(selectBudgetPercentRemaining);
  const budgetPeriodEnd = useAppSelector(selectBudgetPeriodEnd);
  const selectedEffort = useAppSelector(selectSelectedEffort);

  const selectedModel = getModelById(selectedModelId);
  const displayName = selectedModel?.name ?? "Gemini 3.8 Flash";

  const isPaidPlan = userPlan !== "free";
  const effort: LimestoneEffort = selectedEffort ?? "standard";

  // Calculate remaining percentage directly from balanceUsd / monthlyBudgetUsd
  // so small deductions (e.g. Google Flash models) are not rounded back to 100%.
  const hasBudget = budgetData !== null;
  const usagePercent = hasBudget
    ? calculateUsagePercent(budgetBalanceUsd, budgetMonthlyUsd, budgetPercent)
    : 0;
  const usagePercentLabel = hasBudget ? `${formatUsagePercent(usagePercent)} left` : "--";

  const resetTime = formatResetTime(budgetPeriodEnd);

  function handleModelSelect(model: ModelInfo) {
    const isLocked = !canUseModelTier(userPlan, model.tier);
    if (isLocked) return;

    onModelChange(model.id);
    setOpen(false);
  }

  return (
    <TooltipProvider delayDuration={150}>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            className={cn(
              "h-7 gap-1.5 px-2.5 text-xs font-normal text-muted-foreground",
              "hover:text-foreground hover:bg-secondary/60",
              open && "bg-secondary text-foreground",
            )}
          >
            <span className="truncate max-w-36 sm:max-w-44">{displayName}</span>
            <ChevronDown
              className={cn(
                "size-3 opacity-70 transition-transform duration-150",
                open && "rotate-180",
              )}
            />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="start"
          sideOffset={6}
          className="w-[285px] sm:w-[310px] p-1.5 rounded-2xl bg-popover/95 backdrop-blur-md border border-border/80 shadow-2xl text-popover-foreground"
        >
          {/* Section title */}
          <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium text-muted-foreground select-none">
            Model
          </div>

          {/* Real models list */}
          <div className="flex flex-col gap-0.5">
            {MODELS.map((model) => {
              const isSelected =
                model.id === selectedModelId ||
                selectedModel?.id === model.id;

              const isLocked = !canUseModelTier(userPlan, model.tier);

              return (
                <DropdownMenuItem
                  key={model.id}
                  onClick={() => handleModelSelect(model)}
                  disabled={isLocked}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-normal cursor-pointer transition-colors outline-hidden select-none",
                    isSelected
                      ? "bg-secondary text-foreground font-medium"
                      : "text-foreground/90 hover:bg-secondary/60 hover:text-foreground focus:bg-secondary/60 focus:text-foreground",
                    isLocked &&
                      "opacity-50 cursor-not-allowed hover:bg-transparent focus:bg-transparent",
                  )}
                >
                  {/* Left side: Model Name + Info Icon right with the name */}
                  <div className="flex items-center min-w-0 gap-1.5">
                    <span
                      className={cn(
                        "truncate",
                        isLocked ? "text-muted-foreground" : "text-foreground",
                        isSelected && "font-medium text-foreground",
                      )}
                    >
                      {model.name}
                    </span>

                    {/* Info Icon with shadcn Tooltip */}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          role="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                          }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                          }}
                          className="inline-flex pointer-events-auto items-center justify-center p-0.5 rounded text-muted-foreground/60 hover:text-foreground hover:bg-secondary transition-colors cursor-pointer shrink-0"
                          aria-label={`Details for ${model.name}`}
                        >
                          <Info className="size-3" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent
                        side="right"
                        align="center"
                        sideOffset={8}
                        className="z-[70] flex flex-col gap-1 max-w-xs bg-popover/95 backdrop-blur-md border border-border/80 text-popover-foreground px-3 py-2 text-xs shadow-2xl rounded-lg"
                      >
                        <div className="font-semibold text-foreground">{model.name}</div>
                        <p className="text-muted-foreground text-[11px] leading-relaxed">
                          {model.description}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {/* Right side: Pro badge or Checkmark */}
                  <div className="flex items-center gap-1.5 shrink-0 ml-auto pl-2">
                    {isLocked && (
                      <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-500/10 text-amber-500 border border-amber-500/20">
                        <Lock className="size-2.5" />
                        Paid
                      </span>
                    )}

                    {isSelected && (
                      <Check className="size-3.5 text-foreground" />
                    )}
                  </div>
                </DropdownMenuItem>
              );
            })}
          </div>

          <DropdownMenuSeparator className="my-1.5 bg-border/40" />

          {/* View Usage with Flyout Submenu (Usage Limit Component) */}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-normal cursor-pointer text-foreground/90 hover:text-foreground hover:bg-secondary/60 focus:bg-secondary/60 data-open:bg-secondary data-open:text-foreground select-none">
              <div className="flex items-center gap-2">
                {/* Dial/gauge icon matching reference design */}
                <svg
                  className="size-4 shrink-0 text-muted-foreground"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m12 14 4-4" />
                  <path d="M3.34 19a10 10 0 1 1 17.32 0" />
                </svg>
                <span>View Usage</span>
              </div>
            </DropdownMenuSubTrigger>

            <DropdownMenuSubContent
              sideOffset={8}
              alignOffset={-4}
              className="w-72 p-3.5 rounded-2xl bg-popover border border-border shadow-2xl text-popover-foreground z-50 select-none"
            >
              <div className="text-xs font-medium text-muted-foreground mb-3 px-0.5">
                Usage
              </div>

              <div className="flex flex-col gap-2.5 px-0.5">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] font-medium text-foreground">
                      Monthly Usage
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-0.5">
                      {`resets in ${resetTime}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[12px] text-muted-foreground font-normal tabular-nums">
                      {usagePercentLabel}
                    </span>
                    <CircularProgress percent={usagePercent} size={18} strokeWidth={2.5} />
                  </div>
                </div>
              </div>
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          {/* Bottom card for free users */}
          {!isPaidPlan && (
            <div className="mx-1 mt-1.5 rounded-xl bg-secondary/50 border border-border/50 p-2.5 text-left select-none">
              <p className="text-[11px] leading-relaxed text-muted-foreground font-normal">
                You&apos;re on the Free plan. Upgrade to unlock all models and higher usage limits.
              </p>
              <Link
                href="/pricing"
                onClick={() => setOpen(false)}
                className="mt-1 inline-block text-[11px] text-primary hover:text-primary/80 underline font-normal cursor-pointer transition-colors"
                >
                View plans
              </Link>
            </div>
          )}

          {/* Limestone effort level selector - only for the `limestone` model */}
          {selectedModelId === "limestone" && (
            <div className="mx-1 mt-1.5 rounded-xl bg-secondary/50 border border-border/50 p-2.5 text-left select-none">
              <p className="text-[11px] leading-relaxed text-muted-foreground font-normal">
                Limestone Effort
              </p>
              <select
                className="w-full px-2 py-1 rounded text-sm text-foreground bg-transparent cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/60"
                value={effort}
                onChange={(e) => {
                  const next = e.target.value as LimestoneEffort;
                  if (!isPaidPlan && next !== "standard") return;
                  onEffortChange?.(next);
                  onModelChange("limestone");
                  setOpen(false);
                }}
              >
                <option value="standard">{LIMESTONE_EFFORT_LABELS.standard}</option>
                <option value="low" disabled={!isPaidPlan}>
                  {LIMESTONE_EFFORT_LABELS.low}
                </option>
                <option value="medium" disabled={!isPaidPlan}>
                  {LIMESTONE_EFFORT_LABELS.medium}
                </option>
                <option value="high" disabled={!isPaidPlan}>
                  {LIMESTONE_EFFORT_LABELS.high}
                </option>
              </select>
              <p className="text-[10px] text-muted-foreground mt-1">
                Only {LIMESTONE_EFFORT_LABELS.standard} is available on the Free tier;
                all four levels on paid plans.
              </p>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </TooltipProvider>
  );
}
