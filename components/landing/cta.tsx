"use client";

import React from "react";
import Link from "next/link";
import { Show } from "@clerk/nextjs";
import { ArrowRight, Check } from "@/components/icons";

export function CTA() {
  return (
    <section className="py-20 md:py-28 border-t border-border/40 bg-muted/20 relative overflow-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-foreground mb-4 leading-tight">
          Start building production software today.
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto mb-8 leading-relaxed">
          Join thousands of developers and creators turning natural language ideas into
          deployed, functional web applications in seconds.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
          <Show when="signed-out">
            <Link
              href="/sign-in"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-5 text-xs font-medium rounded-md bg-foreground text-background hover:bg-foreground/90 transition-all shadow-xs active:scale-[0.98]"
            >
              <span>Start Building Free</span>
              <ArrowRight size={13} className="shrink-0" />
            </Link>
            <Link
              href="/pricing"
              className="w-full sm:w-auto inline-flex items-center justify-center h-10 px-4 text-xs font-medium rounded-md border border-border/60 bg-secondary/50 text-foreground hover:bg-secondary transition-colors"
            >
              View Pricing Plans
            </Link>
          </Show>

          <Show when="signed-in">
            <Link
              href="/dashboard"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-5 text-xs font-medium rounded-md bg-foreground text-background hover:bg-foreground/90 transition-all shadow-xs active:scale-[0.98]"
            >
              <span>Go to Dashboard</span>
              <ArrowRight size={13} className="shrink-0" />
            </Link>
          </Show>
        </div>

        {/* Value props */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Check size={13} className="text-emerald-500" />
            <span>No credit card required</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Check size={13} className="text-emerald-500" />
            <span>Full ZIP code export</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Check size={13} className="text-emerald-500" />
            <span>Zero vendor lock-in</span>
          </span>
        </div>
      </div>
    </section>
  );
}
