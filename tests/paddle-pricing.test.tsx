import { describe, expect, it } from "vitest";
import {
  createPricePreviewRequest,
  getPricingCountryCode,
  type Tier,
} from "@/lib/paddle-pricing";
import { getPlanUsageLimitLabel } from "@/lib/plans";

const tiers: Pick<Tier, "priceId">[] = [
  { priceId: { month: "pri_starter_month", year: "pri_starter_year" } },
  { priceId: { month: "pri_pro_month", year: "pri_pro_year" } },
  { priceId: { month: "pri_advanced_month", year: "pri_advanced_year" } },
];

describe("Paddle pricing preview requests", () => {
  it("omits country information when no usable country header is available", () => {
    expect(getPricingCountryCode(null)).toBeUndefined();
    expect(getPricingCountryCode("OTHERS")).toBeUndefined();

    expect(createPricePreviewRequest(tiers, "month")).toEqual({
      items: [
        { priceId: "pri_starter_month", quantity: 1 },
        { priceId: "pri_pro_month", quantity: 1 },
        { priceId: "pri_advanced_month", quantity: 1 },
      ],
    });
  });

  it("uses the supplied country and selected yearly price IDs", () => {
    expect(getPricingCountryCode(" gb ")).toBe("GB");
    expect(createPricePreviewRequest(tiers, "year", "GB")).toEqual({
      items: [
        { priceId: "pri_starter_year", quantity: 1 },
        { priceId: "pri_pro_year", quantity: 1 },
        { priceId: "pri_advanced_year", quantity: 1 },
      ],
      address: { countryCode: "GB" },
    });
  });

  it("never passes an app-side unknown sentinel to Paddle", () => {
    expect(createPricePreviewRequest(tiers, "month", "OTHERS")).toEqual({
      items: [
        { priceId: "pri_starter_month", quantity: 1 },
        { priceId: "pri_pro_month", quantity: 1 },
        { priceId: "pri_advanced_month", quantity: 1 },
      ],
    });
  });

  it("compares each paid plan usage limit to its immediate lower plan", () => {
    expect(getPlanUsageLimitLabel("starter")).toBe("6x Free limit");
    expect(getPlanUsageLimitLabel("pro")).toBe("5x Starter limit");
    expect(getPlanUsageLimitLabel("advanced")).toBe("3x Pro limit");
  });
});
