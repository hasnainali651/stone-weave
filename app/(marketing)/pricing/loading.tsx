import "@/styles/stoneweave.css";
import Link from "next/link";
import { LogoMark } from "@/components/stoneweave";
import { Skeleton } from "@/components/ui/skeleton";

export default function PricingLoading() {
  return (
    <div className="sw-root">
      <div className="sw-pricing-page">
        <div className="sw-inner">
          <header className="sw-pricing-head">
            <Link href="/" className="sw-logo">
              <LogoMark />
              StoneWeave
            </Link>
            <Skeleton className="h-4 w-24 rounded-none bg-white/10" />
          </header>

          <div className="sw-pricing-hero">
            <div className="sw-eyebrow">Pricing</div>
            <Skeleton className="h-12 w-72 max-w-full rounded-none bg-white/10" />
            <Skeleton className="h-5 w-80 max-w-full rounded-none bg-white/10" />
          </div>

          <div className="sw-pricing-controls">
            <Skeleton className="h-10 w-48 rounded-none bg-white/10" />
            <Skeleton className="h-4 w-56 rounded-none bg-white/10" />
          </div>

          <div className="sw-tiers">
            {[0, 1, 2].map((idx) => (
              <section
                key={idx}
                className={`sw-tier ${idx === 1 ? "sw-tier--featured" : ""}`}
              >
                <Skeleton className="h-3.5 w-16 rounded-none bg-white/10" />
                <Skeleton className="mt-4 h-8 w-36 rounded-none bg-white/10" />
                <Skeleton className="mt-3 h-11 w-full rounded-none bg-white/10" />
                <div className="sw-tier-price">
                  <Skeleton className="h-10 w-28 rounded-none bg-white/10" />
                </div>
                <div className="sw-tier-features">
                  <Skeleton className="h-4 w-44 rounded-none bg-white/10" />
                  <Skeleton className="h-4 w-40 rounded-none bg-white/10" />
                  <Skeleton className="h-4 w-48 rounded-none bg-white/10" />
                </div>
                <Skeleton className="h-11 w-full rounded-none bg-white/10" />
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
