"use client";

import React from "react";
import { Check, Minus } from "@/components/icons";

export function Comparison() {
  const comparisons = [
    {
      dimension: "Development Environment",
      legacy: "Manual local node/build configuration, environment variables, and package conflicts.",
      stoneweave: "Instant browser-based environment with automated package resolution and zero machine setup.",
    },
    {
      dimension: "Project Cohesion",
      legacy: "Disjointed single-file code blocks pasted from AI chat windows requiring manual assembly.",
      stoneweave: "Unified project-wide architecture with synchronized layout, routes, components, and data state.",
    },
    {
      dimension: "Verification & Feedback",
      legacy: "Switching back and forth between terminal, IDE, and localhost browser on every change.",
      stoneweave: "Side-by-side interactive runtime preview with responsive viewport testing and sub-100ms updates.",
    },
    {
      dimension: "Code Reliability",
      legacy: "Unverified syntax, missing imports, and broken type signatures from standard LLM prompts.",
      stoneweave: "Full AST syntax tree verification, strict TypeScript typing, and accessible UI primitives.",
    },
    {
      dimension: "Iteration Safety",
      legacy: "Risk of broken code requiring manual git stash, branch switching, or undo history hunting.",
      stoneweave: "Continuous immutable snapshot history on every prompt with visual diffs and 1-click restore.",
    },
  ];

  return (
    <section className="py-20 md:py-28 border-t border-border/40 bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-14 md:mb-16">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mb-3">
            Engineered beyond simple chatbot code generators.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            See how StoneWeave compares to traditional manual development and fragmented AI chat tools.
          </p>
        </div>

        {/* Comparison Table */}
        <div className="rounded-xl border border-border/70 bg-card/60 overflow-hidden shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 border-b border-border/60 bg-muted/40 p-4 text-xs font-semibold text-foreground">
            <div className="md:col-span-3 text-muted-foreground font-mono uppercase tracking-wider text-[11px]">
              Capability
            </div>
            <div className="md:col-span-4 text-muted-foreground font-mono uppercase tracking-wider text-[11px] mt-2 md:mt-0">
              Traditional &amp; Chatbot Tools
            </div>
            <div className="md:col-span-5 text-foreground font-mono uppercase tracking-wider text-[11px] mt-2 md:mt-0">
              StoneWeave Autonomous Studio
            </div>
          </div>

          <div className="divide-y divide-border/40">
            {comparisons.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 p-4 sm:p-5 gap-3 md:gap-4 items-start text-xs transition-colors hover:bg-muted/10"
              >
                <div className="md:col-span-3 font-semibold text-foreground">
                  {item.dimension}
                </div>

                <div className="md:col-span-4 text-muted-foreground flex items-start gap-2 leading-relaxed">
                  <Minus size={13} className="text-muted-foreground/60 shrink-0 mt-0.5" />
                  <span>{item.legacy}</span>
                </div>

                <div className="md:col-span-5 text-foreground flex items-start gap-2 leading-relaxed font-medium">
                  <Check size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>{item.stoneweave}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
