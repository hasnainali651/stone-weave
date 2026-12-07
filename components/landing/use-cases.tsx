"use client";

import React from "react";
import { motion } from "framer-motion";
import { Palette, Terminal, Briefcase, Sparkles } from "@/components/icons";

export function UseCases() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: "easeOut" as const }
    },
  };

  const useCases = [
    {
      icon: <Terminal className="w-8 h-8" />,
      title: "Developers",
      description: "Rapid prototyping and MVPs",
      features: [
        "Skip boilerplate setup",
        "Test ideas in minutes",
        "Export clean, readable code",
        "Integrate with existing workflows"
      ],
      gradient: "from-blue-500/20 to-cyan-500/20",
      border: "border-blue-500/30",
    },
    {
      icon: <Palette className="w-8 h-8" />,
      title: "Designers",
      description: "Interactive prototypes without code",
      features: [
        "Describe UI in natural language",
        "Attach mockups for reference",
        "Iterate with visual feedback",
        "Share live previews instantly"
      ],
      gradient: "from-purple-500/20 to-pink-500/20",
      border: "border-purple-500/30",
    },
    {
      icon: <Briefcase className="w-8 h-8" />,
      title: "Non-Technical Users",
      description: "Build tools without coding knowledge",
      features: [
        "Simple conversational interface",
        "No code experience required",
        "Templates and starting points",
        "Full project management"
      ],
      gradient: "from-green-500/20 to-emerald-500/20",
      border: "border-green-500/30",
    },
  ];

  return (
    <section id="use-cases" className="py-32 bg-surface-container-lowest relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 left-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />

      <div className="max-w-container-max mx-auto px-4 md:px-16 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="font-mono text-sm text-outline mb-4 block uppercase tracking-widest">
            Who It's For
          </span>
          <h2 className="font-sans text-4xl md:text-5xl font-semibold tracking-tight text-white mb-6">
            Built for Everyone
          </h2>
          <p className="font-sans text-lg text-on-surface-variant max-w-2xl mx-auto">
            Whether you're a developer, designer, or entrepreneur, Stone Weave accelerates your workflow from idea to production.
          </p>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20"
        >
          {useCases.map((useCase) => (
            <motion.div
              key={useCase.title}
              variants={itemVariants}
              className={`group relative bg-gradient-to-br ${useCase.gradient} backdrop-blur-sm border ${useCase.border} p-8 hover:scale-105 transition-all duration-300 overflow-hidden`}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl group-hover:bg-white/10 transition-all duration-500" />

              <div className="relative">
                <div className="w-16 h-16 bg-white/10 backdrop-blur-sm border border-white/20 rounded-sm flex items-center justify-center mb-6 text-white group-hover:scale-110 transition-transform duration-300">
                  {useCase.icon}
                </div>

                <h3 className="font-sans text-2xl font-semibold text-white mb-2">
                  {useCase.title}
                </h3>
                <p className="font-sans text-sm text-on-surface-variant mb-6">
                  {useCase.description}
                </p>

                <ul className="space-y-3">
                  {useCase.features.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 shrink-0" />
                      <span className="font-sans text-sm text-on-surface-variant">
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Credit System Info */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="bg-gradient-to-br from-primary/10 via-transparent to-primary/5 border border-primary/20 p-10 md:p-12 backdrop-blur-sm relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />

          <div className="relative grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <Sparkles className="w-6 h-6 text-primary" />
                <span className="font-mono text-sm uppercase tracking-widest text-primary">
                  Credit-Based Billing
                </span>
              </div>
              <h3 className="font-sans text-3xl font-semibold text-white mb-4">
                Pay Only for What You Use
              </h3>
              <p className="font-sans text-base text-on-surface-variant mb-6">
                Start with free credits to explore the platform. Credits are consumed per AI generation, tracked via Clerk authentication. Upgrade plans available for heavy users.
              </p>
              <div className="flex flex-wrap gap-4">
                <div className="bg-white/5 border border-white/10 px-4 py-2">
                  <div className="font-mono text-xs text-outline mb-1">FREE TIER</div>
                  <div className="font-sans text-lg font-semibold text-white">Get Started</div>
                </div>
                <div className="bg-white/5 border border-white/10 px-4 py-2">
                  <div className="font-mono text-xs text-outline mb-1">PAY AS YOU GO</div>
                  <div className="font-sans text-lg font-semibold text-white">Scale Up</div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-black/30 border border-white/10 p-6 backdrop-blur-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-sans text-sm text-on-surface-variant">Per Generation</span>
                  <span className="font-mono text-lg font-semibold text-white">1 Credit</span>
                </div>
                <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full w-1/3 bg-primary rounded-full" />
                </div>
              </div>

              <div className="bg-black/30 border border-white/10 p-6 backdrop-blur-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-sans text-sm text-on-surface-variant">Multi-Model Support</span>
                  <span className="font-mono text-xs text-primary uppercase">Included</span>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="text-xs bg-white/5 border border-white/10 px-2 py-1 text-on-surface-variant">Claude</span>
                  <span className="text-xs bg-white/5 border border-white/10 px-2 py-1 text-on-surface-variant">OpenAI</span>
                  <span className="text-xs bg-white/5 border border-white/10 px-2 py-1 text-on-surface-variant">Google</span>
                  <span className="text-xs bg-white/5 border border-white/10 px-2 py-1 text-on-surface-variant">DeepSeek</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
