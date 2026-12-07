import type { Metadata } from "next";
import { PricingTable } from "@clerk/nextjs";
import { ArrowLeftIcon } from "@/components/icons";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pricing & Plans",
  description: "Flexible pricing plans for developers and teams. Start building full-stack web applications with AI in minutes.",
  openGraph: {
    title: "Pricing & Plans - StoneWeave",
    description: "Flexible pricing plans for developers and teams. Start building full-stack web applications with AI in minutes.",
    url: "https://stoneweave.com/pricing",
  },
  alternates: {
    canonical: "/pricing",
  },
};

export default function PricingPage() {
  return (
    <div className="relative min-h-screen bg-background">
      <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pb-20 pt-10">
        <Link
          href="/dashboard"
          className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon className="size-3.5" />
          <span>Back to dashboard</span>
        </Link>
        <div className="mb-12 text-center">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Choose Your Plan
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Start your free trial today and upgrade to Pro any time. All subscriptions are managed securely via Clerk.
          </p>
        </div>
        <PricingTable for="user" />
        <p className="mt-8 text-center text-sm text-muted-foreground">
          All plans include Live preview, Monaco Code editor, Version control, and Dark mode
        </p>
      </main>
    </div>
  );
}
