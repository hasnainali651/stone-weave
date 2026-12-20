import "@/styles/stoneweave.css";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { SwLogo } from "@/components/stoneweave/brand";
import { PaddlePricing } from "@/components/billing/paddle-pricing";
import type { Tier } from "@/lib/paddle-pricing";
import { getPricingCountryCode } from "@/lib/paddle-pricing";
import { getPlanEntitlements, getPlanUsageLimitLabel } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Pricing & Plans",
  description:
    "Flexible pricing plans for developers and teams. Start building full-stack web applications with AI in minutes.",
  openGraph: {
    title: "Pricing & Plans - StoneWeave",
    description:
      "Flexible pricing plans for developers and teams. Start building full-stack web applications with AI in minutes.",
    url: "https://stoneweave.com/pricing",
  },
  alternates: {
    canonical: "/pricing",
  },
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing ${name}. Set it in your local or deployment environment.`,
    );
  }
  return value;
}

export default async function PricingPage() {
  const requestHeaders = await headers();
  const paddleEnvironment = requiredEnv("PADDLE_ENVIRONMENT");
  if (paddleEnvironment !== "sandbox" && paddleEnvironment !== "live") {
    throw new Error("PADDLE_ENVIRONMENT must be set to sandbox or live.");
  }

  const clientToken = requiredEnv("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN");
  const expectedTokenPrefix = paddleEnvironment === "sandbox" ? "test_" : "live_";
  if (!clientToken.startsWith(expectedTokenPrefix)) {
    throw new Error(
      `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN must begin with ${expectedTokenPrefix} for ${paddleEnvironment}.`,
    );
  }

  const tiers: Tier[] = [
    {
      id: "starter",
      name: "Starter",
      description: "For creators turning an idea into a working app.",
      features: [
        getPlanUsageLimitLabel("starter"),
        `${getPlanEntitlements("starter").maxProjects} active projects`,
        "All models, Ask/Plan/Agent modes & ZIP export",
      ],
      priceId: {
        month: requiredEnv("PADDLE_STARTER_MONTH_PRICE_ID"),
        year: requiredEnv("PADDLE_STARTER_YEAR_PRICE_ID"),
      },
    },
    {
      id: "pro",
      name: "Pro",
      description: "For builders shipping projects more often.",
      features: [
        getPlanUsageLimitLabel("pro"),
        `${getPlanEntitlements("pro").maxProjects} active projects`,
        "All models, Ask/Plan/Agent modes & ZIP export",
      ],
      priceId: {
        month: requiredEnv("PADDLE_PRO_MONTH_PRICE_ID"),
        year: requiredEnv("PADDLE_PRO_YEAR_PRICE_ID"),
      },
    },
    {
      id: "advanced",
      name: "Advanced",
      description: "For high-volume builds and larger projects.",
      features: [
        getPlanUsageLimitLabel("advanced"),
        `${getPlanEntitlements("advanced").maxProjects} active projects`,
        "All models, Ask/Plan/Agent modes & ZIP export",
      ],
      priceId: {
        month: requiredEnv("PADDLE_ADVANCED_MONTH_PRICE_ID"),
        year: requiredEnv("PADDLE_ADVANCED_YEAR_PRICE_ID"),
      },
    },
  ];

  const countryCode = getPricingCountryCode(
    requestHeaders.get("x-vercel-ip-country"),
  );

  const paddleJsEnvironment =
    paddleEnvironment === "live" ? "production" : "sandbox";

  return (
    <div className="sw-root">
      <div className="sw-pricing-page">
        <div className="sw-inner">
          <header className="sw-pricing-head">
            <Link href="/" className="sw-logo">
              <SwLogo height={24} />
            </Link>
            <nav className="sw-pricing-nav" aria-label="Pricing navigation">
              <Link href="/" className="sw-link sw-link--quiet">
                Home
              </Link>
              <Link href="/dashboard" className="sw-btn--outline">
                Dashboard
              </Link>
            </nav>
          </header>

          <div className="sw-pricing-hero">
            <div className="sw-eyebrow">Pricing</div>
            <h1 className="sw-h2">Plans for every build.</h1>
            <p>
              Start free with 3 projects, or upgrade for higher monthly AI usage limits and capacity.
            </p>
          </div>

          <PaddlePricing
            clientToken={clientToken}
            environment={paddleJsEnvironment}
            countryCode={countryCode}
            tiers={tiers}
          />

          <footer className="sw-pricing-foot">
            <span className="sw-caption">
              Free tier includes 3 active projects · Switch or cancel anytime in Settings
            </span>
            <div className="sw-pricing-foot-links">
              <Link href="/sign-in" className="sw-link sw-link--quiet">
                Sign in
              </Link>
              <Link href="/sign-up" className="sw-link sw-link--quiet">
                Create account
              </Link>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
