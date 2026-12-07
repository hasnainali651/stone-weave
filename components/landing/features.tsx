"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Code2,
  Monitor,
  Tablet,
  Smartphone,
  RotateCcw,
  Check,
  FileCode,
  Terminal,
} from "@/components/icons";

export function Features() {
  // Feature 1: AST Code Generation state
  const [activeFileTab, setActiveFileTab] = useState<"layout" | "api" | "state">("layout");

  // Feature 2: Viewport simulator state
  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");

  // Feature 3: Version time machine step
  const [activeVersion, setActiveVersion] = useState<number>(2);

  return (
    <section id="features" className="py-20 md:py-28 border-t border-border/40 bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <div className="max-w-2xl mb-14 md:mb-16">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mb-3">
            Architected for complete software generation.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every layer from prompt interpretation to browser virtualization is engineered
            to produce clean, production-ready applications without boilerplate friction.
          </p>
        </div>

        {/* Feature Grid with Fixed Height & Self-Motion Illustrators */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Feature 1: Multi-File AST Synthesis - FIXED HEIGHT STABILIZED */}
          <div className="lg:col-span-7 rounded-xl border border-border/70 bg-card/60 p-5 sm:p-6 flex flex-col justify-between shadow-xs lg:h-[460px]">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  AST Code Synthesis
                </span>
                <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-lg border border-border/40">
                  <button
                    type="button"
                    onClick={() => setActiveFileTab("layout")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                      activeFileTab === "layout"
                        ? "bg-foreground text-background shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FileCode size={12} />
                    <span>Layout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFileTab("api")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                      activeFileTab === "api"
                        ? "bg-foreground text-background shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Terminal size={12} />
                    <span>API Route</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFileTab("state")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                      activeFileTab === "state"
                        ? "bg-foreground text-background shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Code2 size={12} />
                    <span>Store</span>
                  </button>
                </div>
              </div>

              <div className="min-h-[64px]">
                <h3 className="text-base sm:text-lg font-semibold text-foreground mb-1.5">
                  Surgical multi-file AST code generation.
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Parses real TypeScript syntax trees to insert dependencies, wire route handlers,
                  and export components without syntax hallucinations.
                </p>
              </div>

              {/* Self-motion animated code demonstrator with STRICT FIXED HEIGHT to prevent layout shifts */}
              <div className="h-[210px] min-h-[210px] max-h-[210px] rounded-lg border border-border/60 bg-muted/30 p-3.5 font-mono text-xs overflow-hidden flex flex-col justify-between mt-3">
                <AnimatePresence mode="wait">
                  {activeFileTab === "layout" && (
                    <motion.div
                      key="layout"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-2 flex-1 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="text-foreground font-sans font-medium flex items-center gap-1.5">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          app/layout.tsx (Root Layout)
                        </span>
                        <span className="text-emerald-500 text-[10px]">AST Validated</span>
                      </div>
                      <div className="p-2.5 rounded bg-background border border-border/40 text-[11px] leading-relaxed text-foreground/90 overflow-hidden h-[120px]">
                        <div><span className="text-purple-400">export default function</span> <span className="text-amber-300">RootLayout</span>(&#123; children &#125;) &#123;</div>
                        <div className="pl-3 text-muted-foreground">&#47;&#47; Injected theme provider &amp; layout bounds</div>
                        <div className="pl-3">&lt;<span className="text-cyan-400">ThemeProvider</span> <span className="text-amber-200">attribute</span>=<span className="text-emerald-400">&quot;class&quot;</span>&gt;</div>
                        <div className="pl-6">&lt;<span className="text-cyan-400">AppHeader</span> <span className="text-amber-200">brand</span>=<span className="text-emerald-400">&quot;StoneWeave&quot;</span> /&gt;</div>
                        <div className="pl-6">&#123;children&#125;</div>
                        <div className="pl-3">&lt;&#47;<span className="text-cyan-400">ThemeProvider</span>&gt;</div>
                        <div>&#125;</div>
                      </div>
                      <div className="text-[10px] text-muted-foreground flex items-center justify-between">
                        <span>Clean component tree resolution</span>
                        <span className="text-emerald-500 font-medium">0 syntax errors</span>
                      </div>
                    </motion.div>
                  )}

                  {activeFileTab === "api" && (
                    <motion.div
                      key="api"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-2 flex-1 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="text-foreground font-sans font-medium flex items-center gap-1.5">
                          <span className="size-1.5 rounded-full bg-blue-500" />
                          app/api/data/route.ts (Edge Handler)
                        </span>
                        <span className="text-blue-400 text-[10px]">Cloudflare Worker</span>
                      </div>
                      <div className="p-2.5 rounded bg-background border border-border/40 text-[11px] leading-relaxed text-foreground/90 overflow-hidden h-[120px]">
                        <div><span className="text-purple-400">export async function</span> <span className="text-amber-300">GET</span>(req: Request) &#123;</div>
                        <div className="pl-3 text-muted-foreground">&#47;&#47; Typed key-value query execution</div>
                        <div className="pl-3"><span className="text-blue-400">const</span> records = <span className="text-purple-400">await</span> kvStore.list();</div>
                        <div className="pl-3"><span className="text-purple-400">return</span> Response.json(&#123; data: records &#125;);</div>
                        <div>&#125;</div>
                      </div>
                      <div className="text-[10px] text-muted-foreground flex items-center justify-between">
                        <span>Strict response typing &amp; status codes</span>
                        <span className="text-blue-400 font-medium">Edge Optimized</span>
                      </div>
                    </motion.div>
                  )}

                  {activeFileTab === "state" && (
                    <motion.div
                      key="state"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-2 flex-1 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="text-foreground font-sans font-medium flex items-center gap-1.5">
                          <span className="size-1.5 rounded-full bg-purple-500" />
                          lib/store.ts (Client State)
                        </span>
                        <span className="text-purple-400 text-[10px]">Zustand Store</span>
                      </div>
                      <div className="p-2.5 rounded bg-background border border-border/40 text-[11px] leading-relaxed text-foreground/90 overflow-hidden h-[120px]">
                        <div><span className="text-purple-400">export const</span> <span className="text-amber-300">useAppStore</span> = create((set) =&gt; (&#123;</div>
                        <div className="pl-3">items: [],</div>
                        <div className="pl-3">addItem: (item) =&gt; set((s) =&gt; (&#123; items: [...s.items, item] &#125;)),</div>
                        <div className="pl-3">filter: <span className="text-emerald-400">&quot;all&quot;</span>,</div>
                        <div>&#125;));</div>
                      </div>
                      <div className="text-[10px] text-muted-foreground flex items-center justify-between">
                        <span>Optimistic updates with typed reducers</span>
                        <span className="text-purple-400 font-medium">Reactive Store</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="pt-3 border-t border-border/40 mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Automatic imports and type resolution</span>
              <span className="text-emerald-500 font-mono">100% Typed</span>
            </div>
          </div>

          {/* Feature 2: In-Browser Sandpack Runtime - ILLUSTRATOR ONLY (No image) */}
          <div className="lg:col-span-5 rounded-xl border border-border/70 bg-card/60 p-5 sm:p-6 flex flex-col justify-between shadow-xs lg:h-[460px]">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Browser Virtualization
                </span>
                <div className="flex items-center gap-1 bg-secondary/80 p-0.5 rounded-md border border-border/40">
                  <button
                    type="button"
                    aria-label="Desktop viewport"
                    onClick={() => setViewportMode("desktop")}
                    className={`p-1.5 rounded transition-colors cursor-pointer ${
                      viewportMode === "desktop" ? "bg-foreground text-background" : "text-muted-foreground"
                    }`}
                  >
                    <Monitor size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label="Tablet viewport"
                    onClick={() => setViewportMode("tablet")}
                    className={`p-1.5 rounded transition-colors cursor-pointer ${
                      viewportMode === "tablet" ? "bg-foreground text-background" : "text-muted-foreground"
                    }`}
                  >
                    <Tablet size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label="Mobile viewport"
                    onClick={() => setViewportMode("mobile")}
                    className={`p-1.5 rounded transition-colors cursor-pointer ${
                      viewportMode === "mobile" ? "bg-foreground text-background" : "text-muted-foreground"
                    }`}
                  >
                    <Smartphone size={12} />
                  </button>
                </div>
              </div>

              <div className="min-h-[64px]">
                <h3 className="text-base sm:text-lg font-semibold text-foreground mb-1.5">
                  Client-side runtime virtualization.
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Boots in-browser Sandpack containers instantly with Hot Module Replacement
                  across desktop, tablet, and mobile breakpoints.
                </p>
              </div>

              {/* Responsive Vector Runtime Illustrator (Replacing the static screenshot image) */}
              <div className="h-[210px] min-h-[210px] max-h-[210px] rounded-lg border border-border/60 bg-muted/30 p-3 overflow-hidden flex flex-col justify-between relative mt-3">
                <div
                  className={`mx-auto w-full transition-all duration-300 rounded-md border border-border/60 bg-background p-3 flex flex-col justify-between h-[160px] ${
                    viewportMode === "mobile"
                      ? "max-w-[200px]"
                      : viewportMode === "tablet"
                      ? "max-w-[300px]"
                      : "max-w-full"
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-border/40">
                    <div className="flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[10px] font-semibold text-foreground truncate">
                        {viewportMode === "desktop" ? "Desktop (1280px)" : viewportMode === "tablet" ? "Tablet (768px)" : "Mobile (375px)"}
                      </span>
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground">HMR &lt;80ms</span>
                  </div>

                  <div className="space-y-1.5 my-auto">
                    <div className="h-3 w-3/4 rounded bg-secondary/80" />
                    <div className="h-2 w-full rounded bg-secondary/50" />
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <div className="h-6 rounded bg-card border border-border/40 p-1 flex items-center justify-between text-[9px] font-mono">
                        <span className="text-foreground">State</span>
                        <Check size={10} className="text-emerald-500" />
                      </div>
                      <div className="h-6 rounded bg-card border border-border/40 p-1 flex items-center justify-between text-[9px] font-mono">
                        <span className="text-foreground">DOM</span>
                        <span className="text-[9px] text-emerald-500">Synced</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-border/40 flex items-center justify-between text-[9px] text-muted-foreground">
                    <span>Sandpack Runtime</span>
                    <span className="text-emerald-500 font-medium">Active</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1">
                  <span>Zero local Node.js or Docker setup required</span>
                  <span className="text-emerald-500 font-mono">Instant Boot</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-border/40 mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Hot Module Replacement (HMR)</span>
              <span className="text-emerald-500 font-medium">Sub-100ms Updates</span>
            </div>
          </div>

          {/* Feature 3: Time-Machine Versioning & Instant Rollback */}
          <div className="lg:col-span-6 rounded-xl border border-border/70 bg-card/60 p-5 sm:p-6 flex flex-col justify-between shadow-xs lg:h-[400px]">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Version Timeline
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground">
                  <RotateCcw size={11} />
                  <span>Granular Snapshots</span>
                </span>
              </div>

              <div className="min-h-[56px]">
                <h3 className="text-base sm:text-lg font-semibold text-foreground mb-1.5">
                  Time-machine snapshots with visual diffs.
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Every prompt and manual edit creates an immutable snapshot. Compare visual changes
                  side-by-side and roll back to any historical checkpoint in one click.
                </p>
              </div>

              {/* Self-motion animated timeline scrubber */}
              <div className="p-3.5 rounded-lg border border-border/60 bg-muted/20 space-y-3 mt-3">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 0, label: "v1.0 Baseline", time: "10 mins ago" },
                    { id: 1, label: "v1.1 API Hook", time: "5 mins ago" },
                    { id: 2, label: "v1.2 Styled UI", time: "Just now" },
                  ].map((ver) => (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() => setActiveVersion(ver.id)}
                      className={`p-2 rounded text-left border transition-all cursor-pointer ${
                        activeVersion === ver.id
                          ? "bg-foreground text-background border-foreground shadow-xs"
                          : "bg-card border-border/50 text-foreground hover:bg-secondary/50"
                      }`}
                    >
                      <div className="text-[11px] font-semibold truncate">{ver.label}</div>
                      <div
                        className={`text-[9px] ${
                          activeVersion === ver.id ? "text-background/70" : "text-muted-foreground"
                        }`}
                      >
                        {ver.time}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="p-2.5 rounded bg-background border border-border/40 font-mono text-[11px] text-muted-foreground flex items-center justify-between">
                  <span>
                    Snapshot #{activeVersion + 1}: 3 files modified (+42 / -8 lines)
                  </span>
                  <span className="text-emerald-500 font-semibold">1-Click Restore</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-border/40 mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Automatic rollback checkpoint on every prompt</span>
              <span className="text-foreground font-mono">100% deterministic</span>
            </div>
          </div>

          {/* Feature 4: Production Foundation (React 19 + Tailwind v4 + TypeScript) */}
          <div className="lg:col-span-6 rounded-xl border border-border/70 bg-card/60 p-5 sm:p-6 flex flex-col justify-between shadow-xs lg:h-[400px]">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Modern Stack
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-500">
                  <Check size={12} />
                  <span>Standard Ecosystem</span>
                </span>
              </div>

              <div className="min-h-[56px]">
                <h3 className="text-base sm:text-lg font-semibold text-foreground mb-1.5">
                  Production-grade TypeScript &amp; Tailwind v4.
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Generates clean code that adheres to production engineering standards.
                  Utilizes standard npm packages, accessible primitives, and modern conventions.
                </p>
              </div>

              {/* Dependency and architecture stack illustrator */}
              <div className="p-3 rounded-lg border border-border/60 bg-muted/20 font-mono text-xs space-y-2 mt-3">
                <div className="flex items-center justify-between text-[11px] pb-1.5 border-b border-border/40 text-muted-foreground">
                  <span>Standard Architecture Stack</span>
                  <span className="text-emerald-500">Production Ready</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded bg-card border border-border/40 flex items-center justify-between">
                    <span className="text-foreground font-medium">React 19</span>
                    <span className="text-[10px] text-muted-foreground">Latest</span>
                  </div>
                  <div className="p-2 rounded bg-card border border-border/40 flex items-center justify-between">
                    <span className="text-foreground font-medium">Tailwind CSS v4</span>
                    <span className="text-[10px] text-muted-foreground">Modern Engine</span>
                  </div>
                  <div className="p-2 rounded bg-card border border-border/40 flex items-center justify-between">
                    <span className="text-foreground font-medium">Next.js 16</span>
                    <span className="text-[10px] text-muted-foreground">App Router</span>
                  </div>
                  <div className="p-2 rounded bg-card border border-border/40 flex items-center justify-between">
                    <span className="text-foreground font-medium">TypeScript 5</span>
                    <span className="text-[10px] text-emerald-500">Strict Types</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-border/40 mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Zero proprietary wrappers or runtime locks</span>
              <span className="text-foreground font-mono">Standard React</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
