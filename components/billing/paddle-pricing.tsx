"use client";

import {
  initializePaddle,
  type Environments,
  type Paddle,
} from "@paddle/paddle-js";
import { Skeleton } from "@/components/ui/skeleton";
import {
  createPricePreviewRequest,
  type BillingCycle,
  type Tier,
} from "@/lib/paddle-pricing";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { createApiClient } from "@/lib/api-client";
import { normalizePlanId } from "@/lib/plans";

interface PaddlePricingProps {
  clientToken: string;
  environment: Environments;
  countryCode?: string;
  tiers: Tier[];
}

function getErrorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

function formatTrialPeriod(
  trialPeriod: { frequency: number; interval: string } | null | undefined,
): string | null {
  if (!trialPeriod || trialPeriod.frequency <= 0) return null;
  return `${trialPeriod.frequency}-${trialPeriod.interval} free trial`;
}

function resolveActiveTierIndex(
  tiers: Tier[],
  currentPlan: string | null,
  hasPaddleSubscription: boolean,
): number {
  if (!hasPaddleSubscription && (!currentPlan || currentPlan === "free")) {
    return -1;
  }
  const normalized = normalizePlanId(currentPlan);
  if (normalized === "advanced") {
    return tiers.findIndex((t) => t.id === "advanced");
  }
  if (normalized === "pro") {
    return tiers.findIndex((t) => t.id === "pro");
  }
  if (normalized === "starter" || hasPaddleSubscription) {
    return tiers.findIndex((t) => t.id === "starter");
  }
  return -1;
}

export function PaddlePricing({
  clientToken,
  environment,
  countryCode,
  tiers,
}: PaddlePricingProps) {
  const { getToken, isSignedIn } = useAuth();
  const api = useMemo(() => createApiClient(getToken), [getToken]);
  const [paddle, setPaddle] = useState<Paddle | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("month");
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkoutTier, setCheckoutTier] = useState<string | null>(null);
  const [activePlanState, setActivePlanState] = useState<{
    currentPlan: string | null;
    hasPaddleSubscription: boolean;
  }>({ currentPlan: null, hasPaddleSubscription: false });
  const [previewState, setPreviewState] = useState<{
    requestKey: string;
    prices?: Record<string, string>;
    trials?: Record<string, string | null>;
    error?: string;
  } | null>(null);
  const previewRequest = useMemo(
    () => createPricePreviewRequest(tiers, billingCycle, countryCode),
    [tiers, billingCycle, countryCode],
  );
  const requestKey = JSON.stringify(previewRequest);
  const previewMatchesRequest = previewState?.requestKey === requestKey;
  const formattedPrices = useMemo(
    () => (previewMatchesRequest ? previewState?.prices ?? {} : {}),
    [previewMatchesRequest, previewState],
  );
  const trialLabels = useMemo(
    () => (previewMatchesRequest ? previewState?.trials ?? {} : {}),
    [previewMatchesRequest, previewState],
  );
  const isLoadingPrices = Boolean(paddle) && !previewMatchesRequest;
  const visibleError =
    error ?? (previewMatchesRequest ? previewState?.error ?? null : null);

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const instance = await initializePaddle({ token: clientToken, environment });
        if (!instance) {
          throw new Error("Paddle.js did not initialize.");
        }
        if (active) {
          setPaddle(instance);
          setError(null);
        }
      } catch (cause) {
        if (active) {
          setError(getErrorMessage(cause, "Could not initialize Paddle checkout."));
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [clientToken, environment]);

  useEffect(() => {
    if (!isSignedIn) return;

    let active = true;
    api.billing
      .paddleConfig()
      .then((config) => {
        if (active) {
          setActivePlanState({
            currentPlan: config.currentPlan,
            hasPaddleSubscription: config.hasPaddleSubscription,
          });
        }
      })
      .catch(() => {
        // Unauthenticated or billing config unavailable; keep default unsubscribed state.
      });

    return () => {
      active = false;
    };
  }, [api, isSignedIn]);

  useEffect(() => {
    if (!paddle) return;

    let active = true;

    paddle
      .PricePreview(previewRequest)
      .then((preview) => {
        const nextPrices: Record<string, string> = {};
        const nextTrials: Record<string, string | null> = {};

        for (const tier of tiers) {
          const item = preview.data.details.lineItems.find(
            (lineItem) => lineItem.price.id === tier.priceId[billingCycle],
          );
          if (!item?.formattedTotals.total) {
            throw new Error(
              `Paddle did not return a price preview for the ${tier.name} plan.`,
            );
          }
          nextPrices[tier.name] = item.formattedTotals.total;
          nextTrials[tier.name] = formatTrialPeriod(item.price.trialPeriod);
        }

        if (active) {
          setPreviewState({ requestKey, prices: nextPrices, trials: nextTrials });
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setPreviewState({
            requestKey,
            error: getErrorMessage(cause, "Could not load localized prices."),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [paddle, previewRequest, requestKey, tiers, billingCycle]);

  const activeTierIndex = useMemo(
    () =>
      resolveActiveTierIndex(
        tiers,
        isSignedIn ? activePlanState.currentPlan : null,
        Boolean(isSignedIn && activePlanState.hasPaddleSubscription),
      ),
    [tiers, isSignedIn, activePlanState],
  );

  const openCheckoutOrPortal = useCallback(
    async (tier: Tier, usePortal: boolean) => {
      if (!usePortal && (!paddle || !formattedPrices[tier.name])) return;

      setError(null);
      setCheckoutTier(tier.id);
      try {
        if (usePortal) {
          const portal = await api.billing.paddlePortal();
          window.location.assign(portal.url);
          return;
        }
        const transaction = await api.billing.paddleCheckout({
          plan: tier.id,
          billingCycle,
          requestId: crypto.randomUUID(),
        });
        paddle!.Checkout.open({
          transactionId: transaction.transactionId,
          settings: {
            displayMode: "overlay",
            variant: "one-page",
            successUrl: `${window.location.origin}/welcome`,
          },
        });
      } catch (cause) {
        setError(
          getErrorMessage(
            cause,
            usePortal
              ? "Could not open billing portal."
              : "Could not open Paddle checkout.",
          ),
        );
      } finally {
        setCheckoutTier(null);
      }
    },
    [api, paddle, formattedPrices, billingCycle],
  );

  const isPendingPrices = isInitializing || isLoadingPrices;

  return (
    <div>
      <div className="sw-pricing-controls">
        <div
          role="group"
          aria-label="Billing period"
          className="sw-toggle"
        >
          {(["month", "year"] as const).map((cycle) => (
            <button
              key={cycle}
              type="button"
              aria-pressed={billingCycle === cycle}
              onClick={() => {
                setError(null);
                setBillingCycle(cycle);
              }}
            >
              {cycle === "month" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
        {visibleError ? (
          <div role="status" aria-live="polite" className="sw-caption">
            Localized prices unavailable
          </div>
        ) : isPendingPrices ? (
          <div role="status" aria-live="polite" className="sw-caption">
            <Skeleton className="h-4 w-48 rounded-none bg-white/10" />
          </div>
        ) : (
          <div className="sw-caption">
            {billingCycle === "month" ? "Billed monthly" : "Billed annually"}
          </div>
        )}
      </div>

      <div className="sw-tiers">
        {tiers.map((tier, index) => {
          const isFeatured = tier.name === "Pro";
          const price = formattedPrices[tier.name];
          const trialLabel = trialLabels[tier.name];
          const hasActivePlan = activeTierIndex >= 0;
          const isCurrentPlan = hasActivePlan && index === activeTierIndex;
          const isLowerPlan = hasActivePlan && index < activeTierIndex;
          const isHigherPlan = hasActivePlan && index > activeTierIndex;

          const usePortal = isCurrentPlan || isHigherPlan || isLowerPlan;
          const buttonLabel = isCurrentPlan
            ? checkoutTier === tier.id
              ? "Opening portal…"
              : "Manage / Cancel plan"
            : isLowerPlan
            ? checkoutTier === tier.id
              ? "Opening portal…"
              : `Downgrade to ${tier.name}`
            : isHigherPlan
            ? checkoutTier === tier.id
              ? "Opening portal…"
              : `Switch to ${tier.name}`
            : checkoutTier === tier.id
            ? "Starting checkout…"
            : `Subscribe to ${tier.name}`;

          const isDisabled =
            checkoutTier !== null ||
            (!usePortal && (isPendingPrices || !paddle || !price));

          return (
            <section
              key={tier.name}
              className={`sw-tier ${isFeatured ? "sw-tier--featured" : ""} ${
                isCurrentPlan ? "sw-tier--active" : ""
              }`}
            >
              <div className="sw-tier-idx">
                <span>{String(index + 1).padStart(2, "0")}</span>
                {isCurrentPlan ? (
                  <span className="sw-tier-badge sw-tier-badge--active">
                    Active plan
                  </span>
                ) : isFeatured ? (
                  <span className="sw-tier-badge">Recommended</span>
                ) : null}
                {trialLabel ? (
                  <span className="sw-tier-badge">{trialLabel}</span>
                ) : null}
              </div>
              <h2 className="sw-tier-name">{tier.name}</h2>
              <p className="sw-tier-desc">{tier.description}</p>

              <div className="sw-tier-price">
                {isPendingPrices && !visibleError ? (
                  <Skeleton
                    aria-label={`Loading ${tier.name} price`}
                    className="h-11 w-28 rounded-none bg-white/10"
                  />
                ) : (
                  <span aria-live="polite" className="sw-tier-amount">
                    {price ?? "—"}
                  </span>
                )}
                <span className="sw-caption">
                  / {billingCycle === "month" ? "month" : "year"}
                </span>
              </div>

              <ul className="sw-tier-features">
                {tier.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>

              <button
                type="button"
                className={
                  isFeatured || isHigherPlan ? "sw-btn" : "sw-btn--outline"
                }
                onClick={() => openCheckoutOrPortal(tier, usePortal)}
                disabled={isDisabled}
              >
                {buttonLabel}
              </button>
            </section>
          );
        })}
      </div>

      {visibleError && (
        <p role="alert" className="sw-pricing-error">
          {visibleError}
        </p>
      )}
    </div>
  );
}
