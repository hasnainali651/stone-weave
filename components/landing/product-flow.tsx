"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  MessageSquare,
  Layers,
  Sliders,
  Rocket,
} from "@/components/icons";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Conception & Ideation",
    icon: MessageSquare,
    desc: "Describe app goals, define feature requirements, or attach wireframe sketches to shape the product scope.",
    tag: "Concept Shaping",
  },
  {
    step: "02",
    title: "Full-Stack Assembly",
    icon: Layers,
    desc: "Automated generation of responsive UI components, route handlers, and database models according to your spec.",
    tag: "Clean Scaffolding",
  },
  {
    step: "03",
    title: "Interactive Refinement",
    icon: Sliders,
    desc: "Test real user interactions, verify state changes in the viewport, and request targeted styling or logic tweaks.",
    tag: "Live Fine-Tuning",
  },
  {
    step: "04",
    title: "Instant Release & Hand-off",
    icon: Rocket,
    desc: "Publish your live web application to custom domains or export complete source code ready for team Git workflows.",
    tag: "Production Ready",
  },
];

export function ProductFlow() {
  const [activeStep, setActiveStep] = useState(0);

  // Self-motion step progression
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % WORKFLOW_STEPS.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="py-20 md:py-28 border-t border-border/40 bg-muted/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-14 md:mb-16">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mb-3">
            From concept to working software in four steps.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            A frictionless pipeline engineered to guide projects from initial specification
            through verified production release.
          </p>
        </div>

        {/* Steps Grid with Self-Motion Progression */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WORKFLOW_STEPS.map((item, index) => {
            const Icon = item.icon;
            const isActive = activeStep === index;

            return (
              <div
                key={item.step}
                onClick={() => setActiveStep(index)}
                className={`relative rounded-xl border p-5 transition-all duration-300 cursor-pointer flex flex-col justify-between ${
                  isActive
                    ? "bg-card border-foreground/40 shadow-sm"
                    : "bg-card/40 border-border/60 hover:border-border hover:bg-card/70"
                }`}
              >
                <div>
                  {/* Step header */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-mono font-semibold text-muted-foreground">
                      {item.step}
                    </span>
                    <div
                      className={`size-7 rounded-md flex items-center justify-center border transition-colors ${
                        isActive
                          ? "bg-foreground text-background border-foreground"
                          : "bg-secondary text-foreground border-border/40"
                      }`}
                    >
                      <Icon size={14} />
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold text-foreground mb-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                {/* Step indicator tag */}
                <div className="pt-4 mt-4 border-t border-border/40 flex items-center justify-between text-[10px] font-mono">
                  <span className={isActive ? "text-foreground font-medium" : "text-muted-foreground"}>
                    {item.tag}
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="active-indicator"
                      className="size-1.5 rounded-full bg-foreground"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
