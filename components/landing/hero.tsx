"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Show } from "@clerk/nextjs";
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  Eye,
  RefreshCw,
  Sparkles,
  Terminal,
} from "@/components/icons";

const PROMPT_EXAMPLES = [
  {
    prompt: "Build a collaborative project management workspace with real-time task boards and team assignment.",
    mode: "Agent",
    files: ["app/workspace/page.tsx", "components/board/task-card.tsx", "lib/store.ts"],
    status: "Generated in 3.4s • Ready to preview",
  },
  {
    prompt: "Design a developer documentation hub with fuzzy search, markdown parser, and interactive code blocks.",
    mode: "Plan",
    files: ["app/docs/[slug]/page.tsx", "components/mdx/code.tsx", "lib/search.ts"],
    status: "Architected 3 modules • Ready to implement",
  },
  {
    prompt: "Inspect the authentication middleware and optimize session cache invalidation with Cloudflare KV.",
    mode: "Ask",
    files: ["middleware.ts", "lib/auth-session.ts"],
    status: "Identified 1 optimization • Caching plan ready",
  },
];

export function Hero() {
  const [activePromptIndex, setActivePromptIndex] = useState(0);
  const [activeViewTab, setActiveViewTab] = useState<"preview" | "code">("preview");

  // Cycle through prompts automatically for self-motion animation
  useEffect(() => {
    const timer = setInterval(() => {
      setActivePromptIndex((prev) => (prev + 1) % PROMPT_EXAMPLES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const currentScenario = PROMPT_EXAMPLES[activePromptIndex];

  return (
    <section className="relative pt-12 pb-20 md:pt-16 md:pb-28 overflow-hidden">
      {/* Background radial gradient glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-gradient-to-b from-foreground/5 via-foreground/[0.02] to-transparent blur-3xl -z-10"
        aria-hidden="true"
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Main Hero Copy - restrained, professional typography */}
        <div className="max-w-3xl mx-auto text-center mb-10 md:mb-12">
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-foreground leading-[1.14] mb-4"
          >
            Prompt to production web application in seconds.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
            className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto mb-7"
          >
            An autonomous development studio that writes modular code, configures
            dependencies, and boots an interactive in-browser preview with zero vendor lock-in.
          </motion.p>

          {/* Action CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
            className="flex items-center justify-center gap-3"
          >
            <Show when="signed-out">
              <Link
                href="/sign-in"
                className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium rounded-md bg-foreground text-background hover:bg-foreground/90 transition-all shadow-xs active:scale-[0.98]"
              >
                <span>Start Building Free</span>
                <ArrowRight size={13} className="shrink-0" />
              </Link>
            </Show>

            <Show when="signed-in">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium rounded-md bg-foreground text-background hover:bg-foreground/90 transition-all shadow-xs active:scale-[0.98]"
              >
                <span>Open Dashboard</span>
                <ArrowRight size={13} className="shrink-0" />
              </Link>
            </Show>

            <a
              href="#features"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-md border border-border/60 bg-secondary/50 text-foreground hover:bg-secondary transition-colors"
            >
              <span>Explore Features</span>
            </a>
          </motion.div>
        </div>

        {/* Real Studio Workspace Showcase with Self-Motion Animated Illustrators */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative rounded-xl border border-border/80 bg-card/90 shadow-2xl backdrop-blur-sm overflow-hidden"
        >
          {/* Studio Window Titlebar with Official Brand Logo */}
          <div className="h-10 px-4 border-b border-border/60 bg-muted/40 flex items-center justify-between">
            {/* Window Dots & Official Brand Logo from public/ */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-border" />
                <span className="size-2.5 rounded-full bg-border" />
                <span className="size-2.5 rounded-full bg-border" />
              </div>
              <div className="h-3 w-px bg-border/60 mx-1 hidden sm:block" />
              <div className="flex items-center gap-1.5 hidden sm:flex">
                <Image
                  src="/logo-no-bg.svg"
                  alt="StoneWeave"
                  width={14}
                  height={14}
                  className="size-3.5 hidden dark:block object-contain"
                />
                <Image
                  src="/logo-no-bg-black.svg"
                  alt="StoneWeave"
                  width={14}
                  height={14}
                  className="size-3.5 block dark:hidden object-contain"
                />
                <span className="text-[11px] font-mono text-muted-foreground/80">
                  stoneweave-studio v1.0
                </span>
              </div>
            </div>

            {/* View Switcher Tabs */}
            <div className="flex items-center gap-1 bg-secondary/70 p-0.5 rounded-md border border-border/40">
              <button
                type="button"
                onClick={() => setActiveViewTab("preview")}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                  activeViewTab === "preview"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Eye size={12} />
                <span>Live Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveViewTab("code")}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                  activeViewTab === "code"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Code2 size={12} />
                <span>Source Code</span>
              </button>
            </div>

            {/* Live Indicator */}
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden sm:inline">Sandpack Active</span>
            </div>
          </div>

          {/* Main Studio Body: Left Side Autonomous Prompt Stream + Right Side Self-Motion Animated App Illustrator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
            {/* Left: Self-Motion Agent Stream Simulator */}
            <div className="lg:col-span-5 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-border/60 bg-background/50 flex flex-col justify-between">
              <div>
                {/* Agent Header & Mode Badge */}
                <div className="flex items-center justify-between mb-3.5">
                  <div className="flex items-center gap-2">
                    <div className="size-6 rounded-md bg-secondary flex items-center justify-center text-foreground">
                      <Bot size={13} />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-foreground">StoneWeave Agent</div>
                      <div className="text-[10px] text-muted-foreground">Autonomous Full-Stack Builder</div>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-secondary text-foreground border border-border/40">
                    <Sparkles size={10} className="text-foreground" />
                    <span>{currentScenario.mode} Mode</span>
                  </span>
                </div>

                {/* Animated Prompt Box */}
                <div className="p-3 rounded-lg border border-border/60 bg-secondary/30 mb-3.5">
                  <div className="text-[11px] font-mono text-muted-foreground mb-1 flex items-center justify-between">
                    <span>Prompt Input</span>
                    <span className="text-[10px] text-emerald-500 font-sans">Active Stream</span>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={currentScenario.prompt}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.3 }}
                      className="text-xs text-foreground/90 leading-relaxed font-sans"
                    >
                      &ldquo;{currentScenario.prompt}&rdquo;
                    </motion.p>
                  </AnimatePresence>
                </div>

                {/* Self-Motion Execution Steps */}
                <div className="space-y-1.5 mb-3.5">
                  <div className="text-[11px] font-mono text-muted-foreground mb-1">Generated Files</div>
                  {currentScenario.files.map((file, idx) => (
                    <motion.div
                      key={file}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.15, duration: 0.3 }}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-card border border-border/40 text-xs font-mono"
                    >
                      <span className="text-foreground/80 truncate text-[11px]">{file}</span>
                      <Check size={12} className="text-emerald-500 shrink-0 ml-2" />
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Status pill & scenario stepper */}
              <div className="pt-3 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-mono text-[10px] text-foreground/80 truncate">
                  {currentScenario.status}
                </span>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  {PROMPT_EXAMPLES.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Switch to scenario ${i + 1}`}
                      onClick={() => setActivePromptIndex(i)}
                      className={`size-1.5 rounded-full transition-all cursor-pointer ${
                        activePromptIndex === i ? "bg-foreground w-4" : "bg-border"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Self-Motion Animated Live Runtime Illustrator (No static image) */}
            <div className="lg:col-span-7 bg-muted/20 relative flex flex-col justify-between overflow-hidden">
              {activeViewTab === "preview" ? (
                <div className="relative w-full h-full min-h-[380px] p-4 flex flex-col justify-between">
                  {/* Live Simulated Software Application Frame */}
                  <div className="rounded-lg border border-border/80 bg-background p-4 shadow-sm space-y-4 flex-1 flex flex-col justify-between">
                    {/* Simulated In-App Navigation Bar */}
                    <div className="flex items-center justify-between pb-3 border-b border-border/50">
                      <div className="flex items-center gap-2">
                        <div className="size-5 rounded bg-foreground flex items-center justify-center text-background text-[10px] font-bold">
                          SW
                        </div>
                        <span className="text-xs font-semibold text-foreground">Project Workspace</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          ● Online
                        </span>
                        <div className="size-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-mono text-muted-foreground">
                          DEV
                        </div>
                      </div>
                    </div>

                    {/* Animated KPI Metric Cards */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="p-2.5 rounded-md border border-border/50 bg-card/60">
                        <div className="text-[10px] text-muted-foreground mb-0.5">Active Tasks</div>
                        <div className="text-base font-bold text-foreground">24</div>
                        <div className="text-[9px] text-emerald-500 font-mono">+4 completed today</div>
                      </div>
                      <div className="p-2.5 rounded-md border border-border/50 bg-card/60">
                        <div className="text-[10px] text-muted-foreground mb-0.5">Response Time</div>
                        <div className="text-base font-bold text-foreground">18ms</div>
                        <div className="text-[9px] text-emerald-500 font-mono">Edge cache hit</div>
                      </div>
                      <div className="p-2.5 rounded-md border border-border/50 bg-card/60">
                        <div className="text-[10px] text-muted-foreground mb-0.5">Runtime Health</div>
                        <div className="text-base font-bold text-emerald-500">99.9%</div>
                        <div className="text-[9px] text-muted-foreground font-mono">Sandpack ready</div>
                      </div>
                    </div>

                    {/* Animated Vector Chart Component */}
                    <div className="p-3 rounded-md border border-border/50 bg-card/40 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-foreground">Generation Throughput</span>
                        <span className="text-[10px] font-mono text-muted-foreground">Tokens / sec</span>
                      </div>
                      <div className="h-16 w-full flex items-end gap-1 pt-2">
                        {[40, 65, 52, 78, 60, 85, 92, 75, 88, 95, 82, 100].map((h, i) => (
                          <motion.div
                            key={i}
                            initial={{ height: 10 }}
                            animate={{ height: `${h}%` }}
                            transition={{
                              duration: 0.8,
                              delay: i * 0.04,
                              repeat: Infinity,
                              repeatType: "reverse",
                              repeatDelay: 3,
                            }}
                            className="flex-1 rounded-xs bg-foreground/80 hover:bg-foreground transition-colors"
                          />
                        ))}
                      </div>
                    </div>

                    {/* Simulated Live Action Row */}
                    <div className="p-2.5 rounded-md border border-border/40 bg-secondary/30 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-[11px] text-foreground font-medium">HMR Container Active</span>
                      </div>
                      <span className="text-[10px] font-mono text-muted-foreground">Zero Cold Starts</span>
                    </div>
                  </div>

                  {/* Floating Annotation Badges */}
                  <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Terminal size={12} className="text-foreground" />
                      <span>Simulated Live Runtime</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-500 font-medium">
                      <RefreshCw size={11} className="animate-spin" />
                      <span>State Synced</span>
                    </span>
                  </div>
                </div>
              ) : (
                /* Source Code Tab View */
                <div className="p-4 font-mono text-xs text-foreground/90 h-full overflow-hidden flex flex-col justify-between">
                  <div className="space-y-1 text-[11px] leading-relaxed">
                    <div className="text-muted-foreground">&#47;&#47; Generated by StoneWeave Agent (Zero-lockin React + Tailwind)</div>
                    <div><span className="text-purple-400">import</span> React, &#123; useState, useEffect &#125; <span className="text-purple-400">from</span> <span className="text-emerald-400">&quot;react&quot;</span>;</div>
                    <div><span className="text-purple-400">import</span> &#123; WorkspaceGrid, TaskBoard, MemberList &#125; <span className="text-purple-400">from</span> <span className="text-emerald-400">&quot;@/components/workspace&quot;</span>;</div>
                    <div className="py-1" />
                    <div><span className="text-blue-400">export default function</span> <span className="text-amber-300">ProjectStudio</span>() &#123;</div>
                    <div className="pl-4"><span className="text-blue-400">const</span> [activeTab, setActiveTab] = useState(<span className="text-emerald-400">&quot;board&quot;</span>);</div>
                    <div className="pl-4 text-muted-foreground">&#47;&#47; Synchronous client state with optimistic updates</div>
                    <div className="pl-4"><span className="text-blue-400">const</span> &#123; tasks, updateTask &#125; = useProjectTasks();</div>
                    <div className="py-1" />
                    <div className="pl-4"><span className="text-purple-400">return</span> (</div>
                    <div className="pl-8">&lt;<span className="text-cyan-400">main</span> <span className="text-amber-200">className</span>=<span className="text-emerald-400">&quot;p-6 space-y-6 max-w-7xl mx-auto&quot;</span>&gt;</div>
                    <div className="pl-12">&lt;<span className="text-amber-300">WorkspaceGrid</span> <span className="text-amber-200">tasks</span>=&#123;tasks&#125; /&gt;</div>
                    <div className="pl-12">&lt;<span className="text-amber-300">TaskBoard</span> <span className="text-amber-200">onUpdate</span>=&#123;updateTask&#125; /&gt;</div>
                    <div className="pl-8">&lt;/<span className="text-cyan-400">main</span>&gt;</div>
                    <div className="pl-4">);</div>
                    <div>&#125;</div>
                  </div>

                  <div className="pt-3 border-t border-border/40 text-[10px] text-muted-foreground flex items-center justify-between">
                    <span>Exportable as pure standalone Next.js 16 project</span>
                    <span className="text-emerald-500 font-medium">✓ Zero Proprietary Wrappers</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
