"use client";

import React, { useEffect, useState } from "react";
import { useAuth, UserProfile } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaddlePortalButton } from "@/components/billing/paddle-portal-button";
import { createApiClient } from "@/lib/api-client";
import { getPlanEntitlements, getPlanLabel, type PlanId } from "@/lib/plans";

interface SettingsBillingState {
  plan: PlanId;
  balanceUsd: number;
  monthlyBudgetUsd: number;
  periodEnd: string;
  pendingPlan: PlanId | null;
  hasPaddleSubscription: boolean;
  subscriptionStatus: string | null;
  scheduledChangeAction: string | null;
  scheduledChangeAt: string | null;
}

const SettingsPage = () => {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const router = useRouter();
  const [billing, setBilling] = useState<SettingsBillingState | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : "/settings";
      router.replace(`/sign-in?redirect_url=${encodeURIComponent(currentPath)}`);
    }
  }, [isLoaded, isSignedIn, router]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    const api = createApiClient(getToken);
    Promise.all([api.budget.get(), api.billing.paddleConfig().catch(() => null)])
      .then(([budget, paddleCfg]) => {
        if (!active) return;
        setBilling({
          plan: budget.plan,
          balanceUsd: budget.balanceUsd,
          monthlyBudgetUsd: budget.monthlyBudgetUsd,
          periodEnd: budget.periodEnd,
          pendingPlan: budget.pendingPlan ?? null,
          hasPaddleSubscription: Boolean(paddleCfg?.hasPaddleSubscription),
          subscriptionStatus: paddleCfg?.subscriptionStatus ?? null,
          scheduledChangeAction: paddleCfg?.scheduledChangeAction ?? null,
          scheduledChangeAt: paddleCfg?.scheduledChangeAt ?? null,
        });
      })
      .catch(() => {
        // Keep page functional even if worker is momentarily unavailable
      });

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, getToken]);

  if (!isLoaded || !isSignedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <Skeleton className="h-24 w-full max-w-2xl rounded-2xl" />
      </div>
    );
  }

  const entitlements = billing ? getPlanEntitlements(billing.plan) : null;

  return (
    <div className="min-h-full bg-background p-4 sm:p-6 lg:p-8 max-fit mx-auto space-y-8 animate-fade-in">
      <section className="w-full max-w-4xl rounded-xl border border-border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">Billing and subscription</h2>
              {billing && (
                <Badge variant="outline">
                  {getPlanLabel(billing.plan)}
                </Badge>
              )}
              {billing?.subscriptionStatus === "past_due" && (
                <Badge variant="destructive">Past due (7-day grace)</Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {billing && entitlements
                ? `$${billing.balanceUsd.toFixed(2)} / $${billing.monthlyBudgetUsd.toFixed(2)} AI budget remaining · Up to ${entitlements.maxProjects} active projects.`
                : "Update your payment method, manage your subscription, or view invoices."}
            </p>
            {billing?.pendingPlan && (
              <p className="text-xs text-amber-500">
                Scheduled change to {getPlanLabel(billing.pendingPlan)} on{" "}
                {new Date(billing.periodEnd).toLocaleDateString()}.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {billing?.hasPaddleSubscription ? (
              <PaddlePortalButton />
            ) : (
              <Button asChild>
                <Link href="/pricing">Upgrade plan</Link>
              </Button>
            )}
          </div>
        </div>
      </section>
      <UserProfile
        path="/settings"
        appearance={{
          elements: {
            rootBox: "w-full max-w-4xl",
            card: "border-none shadow-none bg-transparent",
          },
        }}
      />
    </div>
  );
};

export default SettingsPage;
