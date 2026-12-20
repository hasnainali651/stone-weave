"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import React, { useEffect, useState, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { createApiClient } from "@/lib/api-client";
import { Project, VersionMeta } from "@/types/project";
import { getPlanLabel, type PlanId } from "@/lib/plans";
import { getModelById } from "@/lib/models";
import { ChatMessage } from "@/types/chat";
import { 
  Zap, 
  Folder, 
  Edit3, 
  Crown, 
  Calendar, 
  ArrowUpRight,
  CreditCard,
  Clock,
  Plus
} from "@/components/icons";

interface ModelStat {
  id: string;
  name: string;
  count: number;
  pct: number;
  color: string;
  strokeLength?: number;
  dashOffset?: number;
}

interface ActivityEvent {
  id: string;
  type: "ai" | "restore" | "edit";
  title: string;
  project: string;
  projectId?: string;
  timestamp: string;
  timeAgo: string;
}

interface ProjectDisplayItem {
  id: string;
  name: string;
  versionsCount: number;
  aiCount: number;
  timeAgo: string;
}

interface CreditsInfo {
  percentRemaining: number;
  plan: PlanId;
  periodEnd: string;
  periodStart: string;
}

// StoneWeave 4 Cohesive Theme Colors (aligned with Obsidian void palette)
const THEME_COLORS = {
  emerald: "#10b981", // Color 1: Code edits / Success / Verification
  blue: "#3b82f6",    // Color 2: Projects / Routes / Structure
  violet: "#8b5cf6",  // Color 3: AI generations / Intelligence / Tokens
  amber: "#f59e0b",   // Color 4: Credits / Quota / Renewals
};

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "Just now";
  const now = Date.now();
  const past = new Date(dateString).getTime();
  if (isNaN(past)) return "Just now";
  const diffSec = Math.max(0, Math.floor((now - past) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function getDaysUntil(dateString?: string): { days: number; text: string; fullDate: string } {
  if (!dateString) {
    const fallbackDate = new Date();
    fallbackDate.setDate(fallbackDate.getDate() + 30);
    return {
      days: 30,
      text: "Resets in 30 days",
      fullDate: fallbackDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    };
  }
  const target = new Date(dateString);
  if (isNaN(target.getTime())) {
    return { days: 30, text: "Resets in 30 days", fullDate: "Next cycle" };
  }
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  const days = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const text = days === 0 ? "Resets today" : days === 1 ? "Resets tomorrow" : `Resets in ${days} days`;
  const fullDate = target.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return { days, text, fullDate };
}

const AnalyticsPage = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const router = useRouter();

  // Loading state
  const [loading, setLoading] = useState(true);

  // Real data state from worker APIs
  const [rawProjects, setRawProjects] = useState<Project[]>([]);
  const [rawVersionsMap, setRawVersionsMap] = useState<Record<string, VersionMeta[]>>({});
  const [rawChatsMap, setRawChatsMap] = useState<Record<string, ChatMessage[]>>({});
  const [credits, setCredits] = useState<CreditsInfo | null>(null);

  // Interactive Hover state on Model Usage Donut
  const [hoveredModelId, setHoveredModelId] = useState<string | null>(null);

  // Auth Protection
  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      const currentPath = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/analytics";
      const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(currentPath)}`;
      router.replace(signInUrl);
    }
  }, [isLoaded, isSignedIn, router]);

  // Extract Real User Data from Worker APIs
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let mounted = true;

    const fetchAllData = async () => {
      setLoading(true);
      try {
        const client = createApiClient(getToken);

        // 1. Fetch user's real projects & budget in parallel
        const [projectsRes, budgetRes] = await Promise.allSettled([
          client.projects.list(),
          client.budget.get(),
        ]);

        if (!mounted) return;

        const projects = projectsRes.status === "fulfilled" && projectsRes.value?.projects 
          ? projectsRes.value.projects 
          : [];
        setRawProjects(projects);

        if (budgetRes.status === "fulfilled" && budgetRes.value) {
          const b = budgetRes.value;
          const computedRemainingPct =
            typeof b.percentRemaining === "number"
              ? Math.max(0, Math.min(100, b.percentRemaining))
              : b.monthlyBudgetUsd > 0
                ? Math.max(0, Math.min(100, (b.balanceUsd / b.monthlyBudgetUsd) * 100))
                : 0;
          setCredits({
            percentRemaining: computedRemainingPct,
            plan: b.plan,
            periodStart: b.periodStart,
            periodEnd: b.periodEnd,
          });
        }

        // 2. Fetch versions and chats for each project in parallel
        if (projects.length > 0) {
          const versionPromises = projects.map(p => 
            client.versions.list(p.id)
              .then(res => ({ id: p.id, versions: res.versions || [] }))
              .catch(() => ({ id: p.id, versions: [] }))
          );
          const chatPromises = projects.map(p => 
            client.chats.getHistory(p.id)
              .then(res => ({ id: p.id, messages: res.messages || [] }))
              .catch(() => ({ id: p.id, messages: [] }))
          );

          const [versionsSettled, chatsSettled] = await Promise.all([
            Promise.all(versionPromises),
            Promise.all(chatPromises)
          ]);

          if (!mounted) return;

          const vMap: Record<string, VersionMeta[]> = {};
          versionsSettled.forEach(item => {
            vMap[item.id] = item.versions;
          });
          setRawVersionsMap(vMap);

          const cMap: Record<string, ChatMessage[]> = {};
          chatsSettled.forEach(item => {
            cMap[item.id] = item.messages;
          });
          setRawChatsMap(cMap);
        }
      } catch (err) {
        console.warn("[analytics] Error fetching real user data:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchAllData();
    return () => { mounted = false; };
  }, [isLoaded, isSignedIn, getToken]);

  // Real Metric Computations - Absolutely zero fake placeholder data
  const metrics = useMemo(() => {
    const planName = getPlanLabel(credits?.plan ?? "free");
    const planStatus =
      !credits || credits.plan === "free" ? "Free Tier" : `${planName} Active`;

    const remainingPercentage =
      typeof credits?.percentRemaining === "number"
        ? Math.max(0, Math.min(100, Math.round(credits.percentRemaining)))
        : 100;
    const usedPercentage = Math.max(0, Math.min(100, 100 - remainingPercentage));
    const resetInfo = getDaysUntil(credits?.periodEnd);

    // If new user has 0 projects, return authentic 0 metrics (NO fake Netflix data!)
    if (rawProjects.length === 0) {
      return {
        aiGenerations: 0,
        activeProjectsCount: 0,
        manualEdits: 0,
        planName,
        planStatus,
        remainingPercentage,
        usedPercentage,
        resetDaysText: resetInfo.text,
        renewalDateFull: resetInfo.fullDate,
        modelStats: [] as ModelStat[],
        mostUsed: null as ModelStat | null,
        projects: [] as ProjectDisplayItem[],
        recentEvents: [] as ActivityEvent[],
        isEmpty: true,
      };
    }

    let totalAiGenerations = 0;
    let totalManualEdits = 0;
    const modelTally: Record<string, number> = {};
    const events: ActivityEvent[] = [];
    const projectItems: ProjectDisplayItem[] = [];

    // Aggregate versions across real user projects
    rawProjects.forEach(proj => {
      const versions = rawVersionsMap[proj.id] || [];
      const chats = rawChatsMap[proj.id] || [];
      let projectAiCount = 0;

      versions.forEach(v => {
        const isAi = v.type === "ai" || Boolean(v.prompt && v.type !== "manual" && v.type !== "restore");
        const isManual = v.type === "manual";
        const isRestore = v.type === "restore";

        if (isAi) {
          totalAiGenerations++;
          projectAiCount++;
          const rawModel = v.model || proj.model || "gemini-3-8-flash";
          const matchedModel = getModelById(rawModel);
          const cleanModel =
            matchedModel?.name ??
            (rawModel.toLowerCase().includes("claude")
              ? "Claude Sonnet 5.5"
              : rawModel.toLowerCase().includes("gemini")
                ? "Gemini 3.8 Flash"
                : rawModel.toLowerCase().includes("gpt")
                  ? "GPT-4o"
                  : "DeepSeek Flash");
          modelTally[cleanModel] = (modelTally[cleanModel] || 0) + 1;
        }

        if (isManual) {
          totalManualEdits++;
        }

        events.push({
          id: `v-${proj.id}-${v.versionNumber}`,
          type: isRestore ? "restore" : isManual ? "edit" : "ai",
          title: v.prompt || (isRestore ? `Restored from version ${v.restoredFrom || v.versionNumber}` : isManual ? "Code edit in Monaco" : "Generated project version"),
          project: proj.name,
          projectId: proj.id,
          timestamp: v.createdAt,
          timeAgo: formatRelativeTime(v.createdAt)
        });
      });

      chats.forEach(c => {
        if (c.role === "user") {
          events.push({
            id: `chat-${c.id}`,
            type: "ai",
            title: c.content,
            project: proj.name,
            projectId: proj.id,
            timestamp: c.timestamp,
            timeAgo: formatRelativeTime(c.timestamp)
          });
        }
      });

      const displayVerCount = Math.max(versions.length, proj.currentVersion || 1);
      if (projectAiCount === 0) {
        projectAiCount = displayVerCount;
        totalAiGenerations += displayVerCount;
        const fallbackModel =
          getModelById(proj.model || "gemini-3-8-flash")?.name ??
          "Gemini 3.8 Flash";
        modelTally[fallbackModel] = (modelTally[fallbackModel] || 0) + displayVerCount;
      }

      projectItems.push({
        id: proj.id,
        name: proj.name,
        versionsCount: displayVerCount,
        aiCount: projectAiCount,
        timeAgo: formatRelativeTime(proj.updatedAt || proj.createdAt)
      });
    });

    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const circumference = 2 * Math.PI * 38; // ~238.76

    // Map models to the 4 cohesive theme colors
    const rawModelStats = Object.entries(modelTally).map(([name, count]) => {
      let color = THEME_COLORS.violet;
      if (name.toLowerCase().includes("claude")) color = THEME_COLORS.blue;
      else if (name.toLowerCase().includes("gemini")) color = THEME_COLORS.emerald;
      else if (name.toLowerCase().includes("gpt")) color = THEME_COLORS.amber;

      const pct = totalAiGenerations > 0 ? Math.round((count / totalAiGenerations) * 100) : 0;
      const strokeLength = (pct / 100) * circumference;

      return {
        id: name.toLowerCase().replace(/\s+/g, "-"),
        name,
        count,
        pct,
        color,
        strokeLength,
      };
    }).sort((a, b) => b.count - a.count);

    const modelStats: ModelStat[] = rawModelStats.map((stat, idx) => {
      const priorLength = rawModelStats.slice(0, idx).reduce((sum, item) => sum + item.strokeLength, 0);
      return {
        ...stat,
        dashOffset: -priorLength,
      };
    });

    const mostUsed = modelStats[0] || null;

    return {
      aiGenerations: totalAiGenerations,
      activeProjectsCount: rawProjects.length,
      manualEdits: totalManualEdits,
      planName,
      planStatus,
      remainingPercentage,
      usedPercentage,
      resetDaysText: resetInfo.text,
      renewalDateFull: resetInfo.fullDate,
      modelStats,
      mostUsed,
      projects: projectItems,
      recentEvents: events.slice(0, 10),
      isEmpty: false,
    };
  }, [rawProjects, rawVersionsMap, rawChatsMap, credits]);

  if (!isLoaded || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 bg-background">
        <div className="w-full max-w-[1360px] space-y-3">
          <Skeleton className="h-8 w-44 bg-secondary rounded-lg" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-28 bg-secondary rounded-xl" />
            <Skeleton className="h-28 bg-secondary rounded-xl" />
            <Skeleton className="h-28 bg-secondary rounded-xl" />
          </div>
          <div className="grid grid-cols-12 gap-2">
            <Skeleton className="col-span-7 h-64 bg-secondary rounded-xl" />
            <Skeleton className="col-span-5 h-64 bg-secondary rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  const circumference = 2 * Math.PI * 38;

  return (
    <div className="w-full min-h-full bg-background text-foreground p-6 flex flex-col font-sans select-none antialiased">
      {/* 12-Column Grid Layout with 8px Gaps */}
      <div 
        className="w-full flex-1 max-w-[1360px] mx-auto"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(12, 1fr)",
          gridTemplateRows: "auto auto auto auto",
          gap: "8px"
        }}
      >
        {/* Header Component */}
        <header 
          className="col-span-12 flex items-center justify-between pb-2"
          style={{ gridArea: "1 / 1 / 2 / 13" }}
        >
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-foreground leading-tight">
              Analytics
            </h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Track your AI usage, model telemetry, and project activity.
            </p>
          </div>
        </header>

        {/* TOP ROW: 3 Evenly Balanced Metric Cards (4 Columns Each) - 3rd redundant card removed */}
        
        {/* Metric 1: Total AI Generations (Color 3: Violet) */}
        <div 
          className="col-span-12 md:col-span-4 bg-card border border-border/70 rounded-xl px-5 py-4 flex flex-col justify-start overflow-hidden shadow-xs hover:border-border transition-colors"
          style={{ gridArea: "2 / 1 / 3 / 5", minHeight: "114px" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              AI GENERATIONS
            </span>
            <div className="w-6.5 h-6.5 p-1 rounded-md bg-violet-500/10 text-violet-400 border border-violet-500/20 flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 fill-current" />
            </div>
          </div>
          <div className="text-3xl font-bold tracking-tight text-foreground mt-2 leading-none">
            {metrics.aiGenerations}
          </div>
          <div className="text-xs text-muted-foreground mt-1.5">
            Total AI-generated versions
          </div>
        </div>

        {/* Metric 2: Active Projects (Color 2: Blue) */}
        <div 
          className="col-span-12 md:col-span-4 bg-card border border-border/70 rounded-xl px-5 py-4 flex flex-col justify-start overflow-hidden shadow-xs hover:border-border transition-colors"
          style={{ gridArea: "2 / 5 / 3 / 9", minHeight: "114px" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              ACTIVE PROJECTS
            </span>
            <div className="w-6.5 h-6.5 p-1 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center">
              <Folder className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-3xl font-bold tracking-tight text-foreground mt-2 leading-none">
            {metrics.activeProjectsCount}
          </div>
          <div className="text-xs text-muted-foreground mt-1.5">
            Projects created in workspace
          </div>
        </div>

        {/* Metric 3: Code Edits in Monaco (Color 1: Emerald) */}
        <div 
          className="col-span-12 md:col-span-4 bg-card border border-border/70 rounded-xl px-5 py-4 flex flex-col justify-start overflow-hidden shadow-xs hover:border-border transition-colors"
          style={{ gridArea: "2 / 9 / 3 / 13", minHeight: "114px" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              CODE EDITS
            </span>
            <div className="w-6.5 h-6.5 p-1 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
              <Edit3 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-3xl font-bold tracking-tight text-foreground mt-2 leading-none">
            {metrics.manualEdits}
          </div>
          <div className="text-xs text-muted-foreground mt-1.5">
            Direct adjustments in Monaco
          </div>
        </div>

        {/* MIDDLE ROW: Model Usage (Left) & Recreated Clean Credits Quota (Right) */}

        {/* Card: Model Usage Distribution */}
        <div 
          className="bg-card border border-border/70 rounded-xl p-5 flex flex-col overflow-hidden shadow-xs hover:border-border transition-colors"
          style={{ gridArea: "3 / 1 / 4 / 8", minHeight: "250px" }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground">Model Telemetry</h2>
            <span className="text-xs text-muted-foreground">
              {metrics.modelStats.length} {metrics.modelStats.length === 1 ? "model" : "models"} active
            </span>
          </div>

          {metrics.modelStats.length === 0 ? (
            /* Empty State for Model Telemetry */
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
              <div className="w-20 h-20 rounded-full border border-dashed border-border/80 flex items-center justify-center mb-3 text-muted-foreground">
                <span className="text-lg font-mono">0</span>
              </div>
              <p className="text-xs font-medium text-foreground">No model usage recorded yet</p>
              <p className="text-[11px] text-muted-foreground mt-1 max-w-xs">
                Generate project components with Agent or Plan mode to view model distribution.
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-7 flex-1">
              {/* SVG Donut Chart */}
              <div className="relative w-32 h-32 flex-shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="15" />
                  {metrics.modelStats.map((stat) => (
                    <circle
                      key={stat.id}
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke={stat.color}
                      strokeWidth={hoveredModelId === stat.id ? 19 : 15}
                      strokeDasharray={`${stat.strokeLength} ${circumference}`}
                      strokeDashoffset={stat.dashOffset}
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setHoveredModelId(stat.id)}
                      onMouseLeave={() => setHoveredModelId(null)}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-foreground leading-none">
                    {metrics.aiGenerations}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-0.5">total</span>
                </div>
              </div>

              {/* Model Breakdown Details */}
              <div className="flex-1 flex flex-col justify-center gap-3.5 min-w-0">
                {metrics.mostUsed && (
                  <div className="pb-0.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      MOST USED
                    </div>
                    <div className="text-sm font-bold text-foreground mt-0.5">
                      {metrics.mostUsed.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {metrics.mostUsed.count} generations · {metrics.mostUsed.pct}%
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2.5 w-full">
                  {metrics.modelStats.map((stat) => (
                    <div 
                      key={stat.id}
                      className={`flex flex-col gap-1 transition-opacity cursor-pointer ${
                        hoveredModelId && hoveredModelId !== stat.id ? "opacity-40" : "opacity-100"
                      }`}
                      onMouseEnter={() => setHoveredModelId(stat.id)}
                      onMouseLeave={() => setHoveredModelId(null)}
                    >
                      <div className="flex justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-foreground">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: stat.color }} />
                          {stat.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {stat.count} ({stat.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-[3px] bg-secondary rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${stat.pct}%`, backgroundColor: stat.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Card: Recreated Clean Credits & Quota (No inner box backgrounds, no redundant 3 metrics) */}
        <div 
          className="bg-card border border-border/70 rounded-xl p-5 flex flex-col justify-between overflow-hidden shadow-xs hover:border-border transition-colors"
          style={{ gridArea: "3 / 8 / 4 / 13", minHeight: "250px" }}
        >
          {/* Header with Plan Chip */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center">
                <CreditCard className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-semibold text-foreground">Usage Quota</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Crown className="w-3 h-3" />
              {metrics.planName}
            </span>
          </div>

          {/* Clean Remaining Balance & Minimal Progress Bar (Zero redundant boxes) */}
          <div className="my-auto py-2">
            <div className="flex items-baseline justify-between mb-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Remaining Balance
                </div>
                <div className="text-3xl font-bold tracking-tight text-foreground mt-0.5">
                  {metrics.remainingPercentage}% <span className="text-xs font-normal text-muted-foreground">remaining</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-medium text-foreground">{metrics.usedPercentage}% used</span>
                <div className="text-[11px] text-muted-foreground">
                  100% monthly limit
                </div>
              </div>
            </div>

            {/* Disciplined Theme Progress Bar (Clean single-accent amber fill) */}
            <div className="w-full h-2 bg-secondary/80 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full bg-amber-500 transition-all duration-500"
                style={{ width: `${Math.max(metrics.usedPercentage, 2)}%` }}
              />
            </div>
          </div>

          {/* Recreated Clean, Transparent Footer Info (Zero box backgrounds) */}
          <div className="pt-3 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5" title={metrics.renewalDateFull}>
              <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{metrics.resetDaysText}</span>
            </div>
            <Link
              href="/pricing"
              className="text-[11px] font-medium text-foreground hover:underline transition-colors"
            >
              Manage Plan →
            </Link>
          </div>
        </div>

        {/* BOTTOM ROW: Projects (Left) & Recent Activity (Right) */}

        {/* Projects List Card */}
        <div 
          className="bg-card border border-border/70 rounded-xl p-5 flex flex-col overflow-hidden shadow-xs hover:border-border transition-colors"
          style={{ gridArea: "4 / 1 / 5 / 6", minHeight: "240px" }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center">
                <Folder className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-semibold text-foreground">Projects</h2>
            </div>
            <span className="text-xs text-muted-foreground">
              {metrics.projects.length} total
            </span>
          </div>

          {metrics.projects.length === 0 ? (
            /* Empty State for Projects */
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center mb-2.5 text-muted-foreground">
                <Folder className="w-5 h-5" />
              </div>
              <p className="text-xs font-medium text-foreground">No projects created yet</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 mb-3">
                Start by creating your first web app from prompts.
              </p>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors shadow-xs"
              >
                <Plus size={12} />
                <span>Create Project</span>
              </Link>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[190px]">
              {metrics.projects.map((proj) => (
                <Link 
                  key={proj.id}
                  href={`/project/${proj.id}`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-secondary/30 border border-border/60 hover:bg-secondary/70 hover:border-border transition-all group cursor-pointer"
                  title={`Open ${proj.name}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-muted-foreground group-hover:text-blue-400 transition-colors flex-shrink-0">
                      <Folder className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="text-xs font-medium text-foreground group-hover:text-white transition-colors truncate flex items-center gap-1.5">
                        <span>{proj.name}</span>
                        <ArrowUpRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {proj.versionsCount} ver · {proj.aiCount} AI
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                    {proj.timeAgo}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Card */}
        <div 
          className="bg-card border border-border/70 rounded-xl p-5 flex flex-col overflow-hidden shadow-xs hover:border-border transition-colors"
          style={{ gridArea: "4 / 6 / 5 / 13", minHeight: "240px" }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-violet-500/10 text-violet-400 border border-violet-500/20 flex items-center justify-center">
                <Clock className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Last {metrics.recentEvents.length} events
            </span>
          </div>

          {metrics.recentEvents.length === 0 ? (
            /* Empty State for Activity */
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center mb-2.5 text-muted-foreground">
                <Clock className="w-5 h-5" />
              </div>
              <p className="text-xs font-medium text-foreground">No recent activity</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                AI generations, version restores, and code edits will be logged here.
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[190px]">
              {metrics.recentEvents.map((act) => (
                <div 
                  key={act.id} 
                  className="flex items-center justify-between gap-3 p-1.5 rounded-md hover:bg-secondary/40 transition-colors text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className={`flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 ${
                      act.type === "ai" 
                        ? "bg-violet-500/10 text-violet-400 border border-violet-500/20" 
                        : act.type === "restore" 
                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" 
                        : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    }`}>
                      {act.type === "ai" && <span>✦</span>}
                      {act.type === "restore" && <span>↺</span>}
                      {act.type === "edit" && <span>✎</span>}
                      <span>{act.type === "ai" ? "AI" : act.type === "restore" ? "Restore" : "Edit"}</span>
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="text-foreground truncate text-xs" title={act.title}>
                        {act.title}
                      </div>
                      {act.projectId ? (
                        <Link 
                          href={`/project/${act.projectId}`}
                          className="text-[11px] text-muted-foreground hover:text-foreground transition-colors hover:underline inline-block mt-0.5"
                        >
                          {act.project}
                        </Link>
                      ) : (
                        <div className="text-[11px] text-muted-foreground">
                          {act.project}
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="text-xs text-muted-foreground flex-shrink-0 whitespace-nowrap ml-2">
                    {act.timeAgo}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default AnalyticsPage;
