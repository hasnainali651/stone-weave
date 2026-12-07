"use client";

import React, { useEffect, useState } from "react";
import { useAuth, UserProfile } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CreditCard,
  Zap,
  Check,
  Shield,
  Layers,
  Sparkles,
  RefreshCw,
  User,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  Server,
} from "@/components/icons";
import { createApiClient } from "@/lib/api-client";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";

function daysUntil(dateString?: string): number {
  if (!dateString) return 30;
  const target = new Date(dateString);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

interface PlanInfo {
  id: "free" | "pro" | "enterprise";
  name: string;
  credits: number;
  projects: number;
  description: string;
}

const PLAN_INFO_MAP: Record<"free" | "pro" | "enterprise", PlanInfo> = {
  free: {
    id: "free",
    name: "Free Starter",
    credits: 50,
    projects: 3,
    description: "Standard model access with 50 monthly credits and 3 active projects.",
  },
  pro: {
    id: "pro",
    name: "Pro Plan",
    credits: 500,
    projects: 12,
    description: "Access to Claude 3.7 Sonnet & GPT-4o, 500 monthly credits, 12 projects, and ZIP exports.",
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise Plan",
    credits: 1000,
    projects: 24,
    description: "1,000 monthly credits, 24 active projects, all AI models, and priority compute queue.",
  },
};

const SettingsPage = () => {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : "/settings";
      router.replace(`/sign-in?redirect_url=${encodeURIComponent(currentPath)}`);
    }
  }, [isLoaded, isSignedIn, router]);

  if (!isLoaded || !isSignedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <Skeleton className="h-24 w-full max-w-2xl rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-background p-4 sm:p-6 lg:p-8 max-fit mx-auto space-y-8 animate-fade-in">
      <UserProfile
        path="/settings"
        appearance={{
          elements: {
            rootBox: "w-full max-w-4xl",
            card: "border-none shadow-none bg-transparent",
          },
        }}
      />
    </div>
  );
};

export default SettingsPage;
