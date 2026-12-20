import type { ChatMode } from "@/types/chat";

export type PlanId = "free" | "starter" | "pro" | "advanced";
export type PaidPlanId = Exclude<PlanId, "free">;
export type ModelTier = "normal" | "premium";

export interface PlanEntitlements {
  id: PlanId;
  label: string;
  monthlyBudgetUsd: number;
  freeMultiplier: number;
  maxProjects: number;
  allowedModelTiers: readonly ModelTier[];
  allowedModes: readonly ChatMode[];
  allowZipExport: boolean;
}

export const PLAN_ENTITLEMENTS: Record<PlanId, PlanEntitlements> = {
  free: {
    id: "free",
    label: "Free",
    monthlyBudgetUsd: 1,
    freeMultiplier: 1,
    maxProjects: 3,
    allowedModelTiers: ["normal"],
    allowedModes: ["ask", "plan", "agent"],
    allowZipExport: true,
  },
  starter: {
    id: "starter",
    label: "Starter",
    monthlyBudgetUsd: 6,
    freeMultiplier: 6,
    maxProjects: 3,
    allowedModelTiers: ["normal", "premium"],
    allowedModes: ["ask", "plan", "agent"],
    allowZipExport: true,
  },
  pro: {
    id: "pro",
    label: "Pro",
    monthlyBudgetUsd: 30,
    freeMultiplier: 30,
    maxProjects: 6,
    allowedModelTiers: ["normal", "premium"],
    allowedModes: ["ask", "plan", "agent"],
    allowZipExport: true,
  },
  advanced: {
    id: "advanced",
    label: "Advanced",
    monthlyBudgetUsd: 90,
    freeMultiplier: 90,
    maxProjects: 12,
    allowedModelTiers: ["normal", "premium"],
    allowedModes: ["ask", "plan", "agent"],
    allowZipExport: true,
  },
};

export function isPlanId(value: unknown): value is PlanId {
  return (
    value === "free" ||
    value === "starter" ||
    value === "pro" ||
    value === "advanced"
  );
}

export function normalizePlanId(raw: unknown): PlanId {
  if (typeof raw !== "string") return "free";
  const normalized = raw.trim().toLowerCase();
  if (normalized === "enterprise") return "advanced";
  if (isPlanId(normalized)) return normalized;
  return "free";
}

export function getPlanEntitlements(plan: unknown): PlanEntitlements {
  return PLAN_ENTITLEMENTS[normalizePlanId(plan)];
}

export function getPlanLabel(plan: unknown): string {
  return `${getPlanEntitlements(plan).label} Plan`;
}

export function canUseModelTier(plan: unknown, tier: ModelTier): boolean {
  return getPlanEntitlements(plan).allowedModelTiers.includes(tier);
}

const PLAN_ORDER: readonly PlanId[] = ["free", "starter", "pro", "advanced"];

export function getPlanUsageLimitLabel(plan: unknown): string {
  const normalized = normalizePlanId(plan);
  const idx = PLAN_ORDER.indexOf(normalized);
  if (idx <= 0) {
    return "Free usage limit";
  }
  const current = PLAN_ENTITLEMENTS[normalized];
  const lower = PLAN_ENTITLEMENTS[PLAN_ORDER[idx - 1]];
  const ratio = Math.round((current.monthlyBudgetUsd / lower.monthlyBudgetUsd) * 10) / 10;
  return `${ratio}x ${lower.label} limit`;
}

export function canExportZip(plan: unknown): boolean {
  return getPlanEntitlements(plan).allowZipExport;
}
