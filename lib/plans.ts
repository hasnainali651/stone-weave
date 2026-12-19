import type { ChatMode } from "@/types/chat";

export type PlanId = "free" | "starter" | "pro" | "advanced";
export type PaidPlanId = Exclude<PlanId, "free">;
export type ModelTier = "normal" | "premium";

export interface PlanEntitlements {
  id: PlanId;
  label: string;
  monthlyBudgetUsd: number;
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
    maxProjects: 3,
    allowedModelTiers: ["normal"],
    allowedModes: ["ask", "plan", "agent"],
    allowZipExport: true,
  },
  starter: {
    id: "starter",
    label: "Starter",
    monthlyBudgetUsd: 6,
    maxProjects: 3,
    allowedModelTiers: ["normal", "premium"],
    allowedModes: ["ask", "plan", "agent"],
    allowZipExport: true,
  },
  pro: {
    id: "pro",
    label: "Pro",
    monthlyBudgetUsd: 30,
    maxProjects: 6,
    allowedModelTiers: ["normal", "premium"],
    allowedModes: ["ask", "plan", "agent"],
    allowZipExport: true,
  },
  advanced: {
    id: "advanced",
    label: "Advanced",
    monthlyBudgetUsd: 90,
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

export function canExportZip(plan: unknown): boolean {
  return getPlanEntitlements(plan).allowZipExport;
}
