import type { PricePreviewParams } from "@paddle/paddle-js";

export type BillingCycle = "month" | "year";

export interface Tier {
  id: "starter" | "pro" | "advanced";
  name: "Starter" | "Pro" | "Advanced";
  description: string;
  features: string[];
  priceId: Record<BillingCycle, string>;
}

export function getPricingCountryCode(
  headerValue: string | null,
): string | undefined {
  const countryCode = headerValue?.trim().toUpperCase();
  if (!countryCode || countryCode === "XX" || !/^[A-Z]{2}$/.test(countryCode)) {
    return undefined;
  }
  return countryCode;
}

export function createPricePreviewRequest(
  tiers: Pick<Tier, "priceId">[],
  billingCycle: BillingCycle,
  countryCode?: string,
): PricePreviewParams {
  const request: PricePreviewParams = {
    items: tiers.map((tier) => ({
      priceId: tier.priceId[billingCycle],
      quantity: 1,
    })),
  };
  const normalizedCountryCode = getPricingCountryCode(countryCode ?? null);

  return normalizedCountryCode
    ? { ...request, address: { countryCode: normalizedCountryCode } }
    : request;
}
