    "use client";

import React from "react";
import { motion } from "framer-motion";
import { Check, X, Sparkles, Zap, Layers, MessageSquare, Code2, GitBranch, Shield, Users, Crown } from "@/components/icons";

type Tier = "free" | "pro" | "enterprise";

interface FeatureRow {
  name: string;
  description?: string;
  free: boolean | string | number;
  pro: boolean | string | number;
  enterprise?: boolean | string | number;
}

interface FeatureGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  rows: FeatureRow[];
}

const featureGroups: FeatureGroup[] = [
  {
    id: "generation",
    label: "AI Generation",
    icon: <Sparkles className="w-4 h-4" />,
    rows: [
      {
        name: "Monthly AI Credits",
        description: "Credits consumed per AI generation based on model selection.",
        free: 50,
        pro: 500,
        enterprise: 1000,
      },
      {
        name: "Standard Models",
        description: "Claude Haiku, GPT-4o Mini, Gemini Flash, DeepSeek V3/R1",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Premium Models",
        description: "Claude Sonnet 4.5, GPT-4o, Gemini Pro — highest code quality",
        free: false,
        pro: true,
        enterprise: true,
      },
      {
        name: "Vision / Image Input",
        description: "Upload reference images for context-aware generation",
        free: "Limited",
        pro: true,
        enterprise: true,
      },
      {
        name: "Streaming Output",
        description: "Real-time streaming response as code generates",
        free: true,
        pro: true,
        enterprise: true,
      },
    ],
  },
  {
    id: "projects",
    label: "Projects & Storage",
    icon: <Layers className="w-4 h-4" />,
    rows: [
      {
        name: "Active Projects",
        description: "Number of projects you can create and keep.",
        free: 3,
        pro: 12,
        enterprise: 24,
      },
      {
        name: "Versions per Project",
        description: "Saved version history with rollback",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "ZIP Export",
        description: "Clean, production-ready ZIP download with zero lock-in",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Project Rename & Organize",
        description: "Full project management controls",
        free: true,
        pro: true,
        enterprise: true,
      },
    ],
  },
  {
    id: "editor",
    label: "Editor & Preview",
    icon: <Code2 className="w-4 h-4" />,
    rows: [
      {
        name: "Monaco Code Editor",
        description: "Full syntax-highlighted editor with direct edits",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Live Sandpack Preview",
        description: "Browser-based live runtime preview with hot reload",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Device Preview Toggle",
        description: "Mobile / Tablet / Desktop viewport simulation",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "File Explorer",
        description: "Navigate generated project structure",
        free: true,
        pro: true,
        enterprise: true,
      },
    ],
  },
  {
    id: "versioning",
    label: "Version Control",
    icon: <GitBranch className="w-4 h-4" />,
    rows: [
      {
        name: "Version Timeline",
        description: "Complete history of every AI generation",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Visual Diffs",
        description: "Side-by-side file change comparison",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "One-click Rollback",
        description: "Restore any previous snapshot instantly",
        free: true,
        pro: true,
        enterprise: true,
      },
    ],
  },
  {
    id: "chat",
    label: "Chat Interface",
    icon: <MessageSquare className="w-4 h-4" />,
    rows: [
      {
        name: "Conversational Refinement",
        description: "Iterate on code through natural language chat",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Context Awareness",
        description: "Chat understands your current project state",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Message History",
        description: "Full chat log persistence per project",
        free: true,
        pro: true,
        enterprise: true,
      },
    ],
  },
  {
    id: "support",
    label: "Support & Extras",
    icon: <Shield className="w-4 h-4" />,
    rows: [
      {
        name: "Community Support",
        description: "Community Discord & docs",
        free: true,
        pro: true,
        enterprise: true,
      },
      {
        name: "Priority Support",
        description: "Fast email & in-app support",
        free: false,
        pro: true,
        enterprise: true,
      },
      {
        name: "Early Feature Access",
        description: "Beta features before public release",
        free: false,
        pro: true,
        enterprise: true,
      },
      {
        name: "Team Seats",
        description: "Multi-user collaboration",
        free: false,
        pro: false,
        enterprise: true,
      },
      {
        name: "Dedicated Manager",
        description: "SSO, custom SLAs, onboarding",
        free: false,
        pro: false,
        enterprise: true,
      },
    ],
  },
];

function renderValue(value: boolean | string | number, tier: Tier) {
  if (typeof value === "boolean") {
    return value ? (
      <Check className={`w-5 h-5 ${tier === "pro" ? "text-emerald-400" : tier === "enterprise" ? "text-amber-400" : "text-white"}`} />
    ) : (
      <X className="w-5 h-5 text-outline" />
    );
  }
  if (typeof value === "number") {
    return (
      <span className="font-mono text-sm font-medium tabular-nums text-on-surface-variant">
        {value.toLocaleString()}
      </span>
    );
  }
  return (
    <span className={`text-sm font-medium ${
      tier === "pro" ? "text-emerald-400" : "text-on-surface-variant"}`}>
      {value}
    </span>
  );
}

const tierBadge = (tier: Tier) => {
  if (tier === "free") {
    return (
      <div className="flex items-center gap-1.5">
        <Zap className="w-4 h-4 text-outline" />
        <span className="font-mono text-xs uppercase tracking-widest text-outline">Free</span>
      </div>
    );
  }
  if (tier === "pro") {
    return (
      <div className="flex items-center gap-1.5">
        <Sparkles className="w-4 h-4 text-emerald-400" />
        <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">Pro</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      <Crown className="w-4 h-4 text-amber-400" />
      <span className="font-mono text-xs uppercase tracking-widest text-amber-400">Enterprise</span>
    </div>
  );
};

export function PlanComparison() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.08 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: "easeOut" as const },
    },
  };

  return (
    <section className="py-20">
      <motion.div
        className="mb-14 text-center"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6 }}
      >
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-outline mb-3 block">
          Feature Matrix
        </span>
        <h2 className="font-sans text-3xl sm:text-4xl font-semibold tracking-tight text-foreground mb-4" style={{ textWrap: "balance" as const }}>
          Compare Every Feature, Side by Side
        </h2>
        <p className="text-muted-foreground text-base max-w-xl mx-auto" style={{ textWrap: "pretty" as const }}>
          Start free, upgrade when you need more power. Every plan includes the core builder — the only question is how far you want to push it.
        </p>
      </motion.div>

      <motion.div
        className="border border-white/5 rounded-lg overflow-hidden bg-surface-container"
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
      >
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            {/* Header row */}
            <motion.div
              variants={itemVariants}
              className="grid grid-cols-[12fr_4fr_4fr_4fr] border-b border-white/10 bg-white/[0.02]"
            >
              <div className="px-6 sm:px-8 py-5 border-r border-white/5">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-outline">
                  Capability
                </span>
              </div>
              <div className="px-4 sm:px-6 py-5 border-r border-white/5 flex items-center justify-center">
                {tierBadge("free")}
              </div>
              <div className="px-4 sm:px-6 py-5 border-r border-white/5 flex items-center justify-center bg-emerald-500/[0.04]">
                {tierBadge("pro")}
              </div>
              <div className="px-4 sm:px-6 py-5 flex items-center justify-center bg-amber-500/[0.03]">
                {tierBadge("enterprise")}
              </div>
            </motion.div>

            {featureGroups.map((group, gi) => (
              <React.Fragment key={group.id}>
                {/* Group header */}
                <motion.div
                  variants={itemVariants}
                  className={`grid grid-cols-[12fr_4fr_4fr_4fr] border-b border-white/5 ${
                    gi !== 0 ? "border-t border-white/[0.03]" : ""
                  } bg-white/[0.015]`}
                >
                  <div className="col-span-4 px-6 sm:px-8 py-3 flex items-center gap-2">
                    <span className="text-on-surface-variant">{group.icon}</span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-on-surface-variant">
                      {group.label}
                    </span>
                  </div>
                </motion.div>

                {/* Feature rows */}
                {group.rows.map((row) => (
                  <motion.div
                    key={row.name}
                    variants={itemVariants}
                    className="grid grid-cols-[12fr_4fr_4fr_4fr] border-b border-white/[0.04] hover:bg-white/[0.015] transition-colors duration-200"
                  >
                    <div className="px-6 sm:px-8 py-4 sm:py-5 border-r border-white/5">
                      <div className="text-sm sm:text-base font-medium text-foreground">
                        {row.name}
                      </div>
                      {row.description && (
                        <div className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                          {row.description}
                        </div>
                      )}
                    </div>
                    <div className="px-4 sm:px-6 py-4 sm:py-5 border-r border-white/5 flex items-center justify-center">
                      {renderValue(row.free, "free")}
                    </div>
                    <div className="px-4 sm:px-6 py-4 sm:py-5 border-r border-white/5 flex items-center justify-center bg-emerald-500/[0.03]">
                      {renderValue(row.pro, "pro")}
                    </div>
                    <div className="px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-center bg-amber-500/[0.02]">
                      {renderValue(row.enterprise ?? false, "enterprise")}
                    </div>
                  </motion.div>
                ))}
              </React.Fragment>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Footer callout */}
      <motion.div
        className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <div className="p-6 rounded-lg border border-white/5 bg-surface-container-lowest">
          <div className="flex items-center gap-2 mb-3">
            <Zap className="w-4 h-4 text-outline" />
            <span className="font-mono text-[10px] uppercase tracking-widest text-outline">Perfect for</span>
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">Hobbyists & Explorers</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Try the full builder with enough credits to prototype a handful of real apps and learn the workflow.
          </p>
        </div>
        <div className="p-6 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-400">Most Popular</span>
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Serious Builders</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Premium models, plenty of credits, priority support — everything you need to ship real products.
            </p>
          </div>
        </div>
        <div className="p-6 rounded-lg border border-amber-500/15 bg-amber-500/[0.03] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-amber-400" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-amber-400">Teams & Orgs</span>
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Teams & Agencies</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Multiple seats, custom onboarding, enterprise SSO and a dedicated point of contact.
            </p>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

