import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";

const mockPricePreview = vi.fn();

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
  useClerk: () => ({ signOut: vi.fn() }),
  useAuth: () => ({ getToken: vi.fn(), isSignedIn: false }),
}));

vi.mock("@paddle/paddle-js", () => ({
  initializePaddle: vi.fn(async () => ({
    PricePreview: mockPricePreview,
    Checkout: { open: vi.fn() },
  })),
}));

import { KineticText } from "@/components/stoneweave/ui/kinetic-text";
import { SiteNav } from "@/components/stoneweave/layout/site-nav";
import { SiteFooter } from "@/components/stoneweave/layout/footer";
import { PaddlePricing } from "@/components/billing/paddle-pricing";
import type { Tier } from "@/lib/paddle-pricing";

const sampleTiers: Tier[] = [
  {
    id: "starter",
    name: "Starter",
    description: "For creators turning an idea into a working app.",
    features: ["6x Free limit", "10 active projects", "ZIP export"],
    priceId: { month: "pri_s_m", year: "pri_s_y" },
  },
  {
    id: "pro",
    name: "Pro",
    description: "For builders shipping projects more often.",
    features: ["5x Starter limit", "30 active projects", "ZIP export"],
    priceId: { month: "pri_p_m", year: "pri_p_y" },
  },
  {
    id: "advanced",
    name: "Advanced",
    description: "For high-volume builds and larger projects.",
    features: ["3x Pro limit", "100 active projects", "ZIP export"],
    priceId: { month: "pri_a_m", year: "pri_a_y" },
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockPricePreview.mockImplementation(async (req: { items: Array<{ priceId: string }> }) => ({
    data: {
      details: {
        lineItems: req.items.map((item, idx) => ({
          price: { id: item.priceId, trialPeriod: null },
          formattedTotals: {
            total: item.priceId.endsWith("_y")
              ? `$${(idx + 1) * 180}`
              : `$${(idx + 1) * 19}`,
          },
        })),
      },
    },
  }));
});

afterEach(() => {
  cleanup();
});

describe("Landing and pricing design & alignment", () => {
  it("renders KineticText without trailing whitespace after the final word of a line", () => {
    const { container } = render(
      <KineticText as="h1" text={"Idea in.\nApp out."} className="sw-display" />,
    );
    const h1 = container.querySelector("h1");
    expect(h1).toHaveAttribute("aria-label", "Idea in. App out.");
    const lineSpans = h1?.querySelectorAll(":scope > span");
    expect(lineSpans).toHaveLength(2);
    expect(lineSpans?.[0].textContent).toBe("Idea in.");
    expect(lineSpans?.[1].textContent).toBe("App out.");
  });

  it("renders SiteNav inside .sw-nav-inner and SiteFooter with Overview and Platform links", async () => {
    const { container } = render(
      <div className="sw-root">
        <SiteNav menuOpen={false} onMenuToggle={vi.fn()} onHome={vi.fn()} />
        <main>
          <h1>StoneWeave</h1>
        </main>
        <SiteFooter onNavigate={vi.fn()} />
      </div>,
    );

    expect(container.querySelector(".sw-nav > .sw-nav-inner")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/sign-in");
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
    const pricingLinks = screen.getAllByRole("link", { name: "Pricing" });
    expect(pricingLinks).toHaveLength(2);
    pricingLinks.forEach((link) => expect(link).toHaveAttribute("href", "/pricing"));
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/sign-up");

    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });

  it("renders PaddlePricing tiers with consistent indices, monthly/yearly toggle, and accessible controls", async () => {
    const { container } = render(
      <div className="sw-root">
        <main>
          <h1>Plans for every build.</h1>
          <PaddlePricing
            clientToken="test_mock_token"
            environment="sandbox"
            tiers={sampleTiers}
          />
        </main>
      </div>,
    );

    await waitFor(() => {
      expect(screen.getByText("$19")).toBeInTheDocument();
      expect(screen.getByText("$38")).toBeInTheDocument();
      expect(screen.getByText("$57")).toBeInTheDocument();
    });

    expect(screen.getByText("Billed monthly")).toBeInTheDocument();
    expect(screen.getByText("Recommended")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Yearly" }));

    await waitFor(() => {
      expect(screen.getByText("Billed annually")).toBeInTheDocument();
      expect(screen.getByText("$180")).toBeInTheDocument();
      expect(screen.getByText("$360")).toBeInTheDocument();
      expect(screen.getByText("$540")).toBeInTheDocument();
    });

    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
