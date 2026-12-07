"use client";

import DeviceToggle, { DeviceMode } from "@/components/editor/device-toggle";
import { PreviewSkeleton } from "@/components/editor/preview-skeleton";
import { Button } from "@/components/ui/button";
import { createApiClient } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Project, ProjectFile } from "@/types/project";
import { useAuth } from "@clerk/nextjs";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { use, useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Code2,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "@/components/icons";
import { toast } from "sonner";
import { useTheme } from "@/components/them-provider";
import { createCodeSandboxPreview } from "@/lib/codesandbox";

const PreviewPanel = dynamic(
  () =>
    import("@/components/editor/preview-panel").then((mod) => mod.PreviewPanel),
  { ssr: false, loading: () => <PreviewSkeleton /> },
);

function FilesToRecord(files: ProjectFile[]): Record<string, string> {
  const record: Record<string, string> = {};
  if (!Array.isArray(files)) return record;
  for (const file of files) {
    if (!file || typeof file.path !== "string") continue;
    record[file.path] = typeof file.content === "string" ? file.content : "";
  }
  return record;
}

interface PreviewPageProps {
  params: Promise<{ projectId: string }>;
}

export default function PreviewPage({ params }: PreviewPageProps) {
  const { projectId } = use(params);
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const { theme } = useTheme();

  const [project, setProject] = useState<Project | null>(null);
  const [files, setFiles] = useState<Record<string, string> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>("desktop");
  const [refreshKey, setRefreshKey] = useState(0);
  const [isGeneratingCsb, setIsGeneratingCsb] = useState(false);

  const handleOpenCsb = async () => {
    if (!files || Object.keys(files).length === 0) return;
    setIsGeneratingCsb(true);
    try {
      const csb = await createCodeSandboxPreview(files, project?.name);
      window.open(csb.previewUrl, "_blank", "noopener,noreferrer");
      navigator.clipboard.writeText(csb.previewUrl);
      toast.success("Live preview URL created!", {
        description: csb.previewUrl + " (copied to clipboard)",
      });
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate csb.app preview URL");
    } finally {
      setIsGeneratingCsb(false);
    }
  };

  const checkSystemTheme = useCallback(() => {
    if (theme === "system" && typeof window !== "undefined") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  }, [theme]);

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    setIsLoading(true);
    setError(null);

    try {
      const client = createApiClient(getToken);
      const [projectRes, filesRes] = await Promise.all([
        client.projects.get(projectId),
        client.projects.getFiles(projectId),
      ]);

      setProject(projectRes.project);
      setFiles(FilesToRecord(filesRes.files));
    } catch (err: unknown) {
      console.error("[PreviewPage] Failed to load project:", err);
      const message =
        err instanceof Error ? err.message : "Failed to load project files";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, [projectId, getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : `/preview/${projectId}`;
      router.replace(`/sign-in?redirect_url=${encodeURIComponent(currentPath)}`);
      return;
    }

    loadProject();
  }, [isLoaded, isSignedIn, loadProject, router, projectId]);

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
    loadProject();
  };

  if (!isLoaded || isLoading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground animate-pulse">
            Loading live preview...
          </p>
        </div>
      </div>
    );
  }

  if (error || !files) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-background p-4">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <div className="rounded-full bg-destructive/10 p-3 text-destructive">
            <AlertCircle className="size-8" />
          </div>
          <h2 className="text-lg font-semibold">Unable to Load Preview</h2>
          <p className="text-sm text-muted-foreground">
            {error ?? "Project files could not be loaded."}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/project/${projectId}`)}
            >
              Back to Editor
            </Button>
            <Button size="sm" onClick={handleRefresh}>
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
      {/* Top Navigation Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-background/95 px-3 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 transition-opacity hover:opacity-80"
          >
            <Image
              width={28}
              height={28}
              loading="eager"
              src={
                theme === "dark" || checkSystemTheme()
                  ? "/logo-no-bg.svg"
                  : "/logo-no-bg-black.svg"
              }
              alt="StoneWeave"
              className="size-7"
            />
          </Link>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push(`/project/${projectId}`)}
            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <ArrowLeft className="size-3.5" />
            <span className="hidden sm:inline">Editor</span>
          </Button>

          <span className="text-border">|</span>

          <span className="max-w-[200px] truncate text-xs font-medium sm:max-w-xs">
            {project?.name ?? "Project Preview"}
          </span>
        </div>

        {/* Center Device Mode Toggles */}
        <div className="hidden md:flex items-center">
          <DeviceToggle
            deviceMode={deviceMode}
            onDeviceModeChange={setDeviceMode}
          />
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenCsb}
            disabled={isGeneratingCsb}
            className="h-8 gap-1.5 px-2.5 text-xs cursor-pointer"
            title="Open standalone csb.app live preview URL"
          >
            {isGeneratingCsb ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ExternalLink className="size-3.5" />
            )}
            <span className="hidden sm:inline">csb.app Link</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            className="h-8 gap-1.5 px-2.5 text-xs cursor-pointer"
            title="Reload Preview"
          >
            <RefreshCw className="size-3.5" />
            <span className="hidden sm:inline">Reload</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={() => router.push(`/project/${projectId}`)}
            className="h-8 gap-1.5 px-3 text-xs cursor-pointer"
          >
            <Code2 className="size-3.5" />
            <span className="hidden sm:inline">Open in Editor</span>
          </Button>
        </div>
      </header>

      {/* Main Preview Area */}
      <main className="relative flex-1 overflow-hidden bg-muted/20">
        <div
          className={cn(
            "h-full w-full transition-all duration-200",
            deviceMode !== "desktop"
              ? "flex items-start justify-center overflow-auto p-4 sm:p-6"
              : "",
          )}
        >
          <div
            className={cn(
              "h-full max-w-full duration-200",
              deviceMode !== "desktop"
                ? "shrink-0 overflow-hidden rounded-lg border border-border shadow-2xl bg-background"
                : "w-full",
            )}
            style={
              deviceMode !== "desktop"
                ? { width: deviceMode === "tablet" ? 768 : 375 }
                : undefined
            }
          >
            <PreviewPanel
              key={refreshKey}
              files={files}
              onError={(err) => {
                console.warn("[Preview Runtime Error]:", err);
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
