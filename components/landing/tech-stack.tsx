"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Code2, Server, Zap, Database } from "@/components/icons";

export function TechStack() {
  const [activeTab, setActiveTab] = useState<"frontend" | "backend">("frontend");

  const techData = {
    frontend: [
      { name: "Next.js 16", desc: "React framework for production" },
      { name: "React 19", desc: "Latest React with concurrent features" },
      { name: "TypeScript", desc: "Type-safe development" },
      { name: "Tailwind CSS", desc: "Utility-first CSS framework" },
      { name: "Clerk", desc: "Authentication & user management" },
      { name: "Framer Motion", desc: "Production-ready animations" },
      { name: "Monaco Editor", desc: "VS Code's editor component" },
      { name: "Sandpack", desc: "Live code execution environment" },
    ],
    backend: [
      { name: "Cloudflare Workers", desc: "Edge computing platform" },
      { name: "Hono", desc: "Ultrafast web framework" },
      { name: "Cloudflare KV", desc: "Distributed key-value storage" },
      { name: "AI SDK", desc: "Multi-provider LLM integration" },
      { name: "Streaming API", desc: "Real-time response generation" },
      { name: "Claude", desc: "Anthropic's advanced AI model" },
      { name: "OpenAI", desc: "GPT models for code generation" },
      { name: "Google AI", desc: "Gemini model integration" },
    ],
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.05 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: "easeOut" as const }
    },
    exit: {
      opacity: 0,
      y: -20,
      transition: { duration: 0.3 }
    },
  };

  return (
    <section id="tech-stack" className="py-32 bg-black relative overflow-hidden">
      {/* Subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_50%,black,transparent)]" />

      <div className="max-w-container-max mx-auto px-4 md:px-16 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="font-mono text-sm text-outline mb-4 block uppercase tracking-widest">
            Technology
          </span>
          <h2 className="font-sans text-4xl md:text-5xl font-semibold tracking-tight text-white mb-6">
            Built with Modern Stack
          </h2>
          <p className="font-sans text-lg text-on-surface-variant max-w-2xl mx-auto">
            Production-grade architecture powered by cutting-edge technologies for speed, scalability, and developer experience.
          </p>
        </motion.div>

        {/* Tab Selector */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex justify-center mb-12"
        >
          <div className="inline-flex bg-white/5 backdrop-blur-sm border border-white/10 p-1 rounded-sm">
            <button
              onClick={() => setActiveTab("frontend")}
              className={`flex items-center gap-2 px-6 py-3 font-mono text-sm uppercase tracking-wider transition-all duration-300 ${
                activeTab === "frontend"
                  ? "bg-primary text-on-primary shadow-lg"
                  : "text-on-surface-variant hover:text-white"
              }`}
            >
              <Code2 className="w-4 h-4" />
              Frontend
            </button>
            <button
              onClick={() => setActiveTab("backend")}
              className={`flex items-center gap-2 px-6 py-3 font-mono text-sm uppercase tracking-wider transition-all duration-300 ${
                activeTab === "backend"
                  ? "bg-primary text-on-primary shadow-lg"
                  : "text-on-surface-variant hover:text-white"
              }`}
            >
              <Server className="w-4 h-4" />
              Backend
            </button>
          </div>
        </motion.div>

        {/* Tech Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {techData[activeTab].map((tech, index) => (
              <motion.div
                key={tech.name}
                variants={itemVariants}
                className="group relative bg-white/5 backdrop-blur-sm border border-white/10 p-6 hover:bg-white/10 hover:border-primary/50 transition-all duration-300 overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-all duration-500" />

                <div className="relative">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-2 h-2 bg-primary rounded-full group-hover:scale-125 transition-transform duration-300" />
                    <h3 className="font-sans text-lg font-semibold text-white">
                      {tech.name}
                    </h3>
                  </div>
                  <p className="font-sans text-sm text-on-surface-variant">
                    {tech.desc}
                  </p>
                </div>

                {/* Hover effect border */}
                <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-gradient-to-r from-primary to-transparent group-hover:w-full transition-all duration-500" />
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>

        {/* Additional Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          <div className="bg-gradient-to-br from-primary/10 to-transparent border border-primary/20 p-8 backdrop-blur-sm">
            <Zap className="w-8 h-8 text-primary mb-4" />
            <h3 className="font-sans text-xl font-semibold text-white mb-2">
              Lightning Fast
            </h3>
            <p className="font-sans text-sm text-on-surface-variant">
              Edge computing and streaming responses deliver instant feedback and real-time generation.
            </p>
          </div>

          <div className="bg-gradient-to-br from-white/5 to-transparent border border-white/10 p-8 backdrop-blur-sm">
            <Database className="w-8 h-8 text-primary mb-4" />
            <h3 className="font-sans text-xl font-semibold text-white mb-2">
              Distributed Storage
            </h3>
            <p className="font-sans text-sm text-on-surface-variant">
              Cloudflare KV provides global, low-latency data access for your projects.
            </p>
          </div>

          <div className="bg-gradient-to-br from-white/5 to-transparent border border-white/10 p-8 backdrop-blur-sm">
            <Code2 className="w-8 h-8 text-primary mb-4" />
            <h3 className="font-sans text-xl font-semibold text-white mb-2">
              Multi-Model AI
            </h3>
            <p className="font-sans text-sm text-on-surface-variant">
              Choose from Anthropic Claude, OpenAI, Google, and DeepSeek for optimal results.
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
