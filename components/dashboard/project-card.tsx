"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Card } from "../ui/card";
import { cn } from "@/lib/utils";
import { Skeleton } from "../ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Button } from "../ui/button";
import { MoreHorizontal, Pencil, Trash } from "@/components/icons";
import { useAppSelector } from "@/lib/store/hooks";
import {
  selectProjectById,
  selectProjectFiles,
} from "@/lib/store/slices/projectsSlice";
import type { RootState } from "@/lib/store";

const ProjectPreview = dynamic(
  () =>
    import("./project-preview").then((mod) => ({
      default: mod.ProjectPreview,
    })),
  { ssr: false },
);

const VIRTUAL_WIDTH = 1024;
const THUMBNAIL_HEIGHT = 160;

export interface ProjectCardProps {
  projectId: string;
  onRename: (id: string) => void;
  onDelete: (id: string) => void;
}

function getRelativeTime(dateString: string): string {
  const now = Date.now();
  const then = new Date(dateString).getTime();
  const diffInSeconds = Math.floor((now - then) / 1000);

  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];

  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, secondsInUnit] of units) {
    if (diffInSeconds >= secondsInUnit) {
      const value = Math.floor(diffInSeconds / secondsInUnit);
      return formatter.format(-value, unit);
    }
  }

  return "just now";
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export const ProjectCard = React.memo(function ProjectCard({
  projectId,
  onRename,
  onDelete,
}: ProjectCardProps) {
  const router = useRouter();

  // Granular Redux subscriptions: only updates when this specific project or its files change
  const project = useAppSelector((state: RootState) =>
    selectProjectById(state, projectId),
  );
  const files = useAppSelector((state: RootState) =>
    selectProjectFiles(state, projectId),
  );

  const thumbnailRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const hasFiles = Boolean(files && Object.keys(files).length > 0);
  const [previewReady, setPreviewReady] = useState(false);
  const handlePreviewLoad = useCallback(() => {
    setPreviewReady(true);
  }, []);

  useEffect(() => {
    if (!thumbnailRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const containerWidth = entry.contentRect.width;
        setScale(containerWidth / VIRTUAL_WIDTH);
      }
    });

    observer.observe(thumbnailRef.current);
    return () => observer.disconnect();
  }, []);

  if (!project) return null;

  const initials = getInitials(project.name);

  return (
    <div onClick={() => router.push(`/project/${project.id}`)}>
      <Card className="group cursor-pointer gap-0 overflow-hidden p-0 transition-all duration-150 hover:border-white/20 hover:brightness-[1.05]">
        <div
          ref={thumbnailRef}
          className={cn(
            "relative overflow-hidden",
            hasFiles
              ? "bg-[#1a1a1a]"
              : "bg-gradient-to-br from-[#6d9cff]/20 via-[#c084fc]/20 to-[#f87171]/20",
          )}
          style={{ height: THUMBNAIL_HEIGHT }}
        >
          {hasFiles && scale > 0 ? (
            <>
              <div
                className="pointer-events-none absolute inset-0 origin-top-left"
                style={{ transform: `scale(${scale})` }}
              >
                <ProjectPreview
                  files={files!}
                  onLoad={handlePreviewLoad}
                />
              </div>

              <div
                className={cn(
                  "absolute inset-0 z-10 transition-opacity duration-500",
                  previewReady
                    ? "pointer-events-none opacity-0"
                    : "opacity-100",
                )}
              >
                <div className="h-full w-full animate-pulse bg-[#1a1a1a] p-3">
                  <div className="h-2.5 w-full rounded bg-white/5">
                    <div className="mt-3 h-12 w-3/2 rounded bg-white/5">
                      <div className="mt-3 space-y-2">
                        <div className="h-2 w-full rounded bg-white/3"></div>
                        <div className="h-2 w-5/6 rounded bg-white/3"></div>
                        <div className="h-2 w-4/6 rounded bg-white/3"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : files === undefined ? (
            <Skeleton className="absolute inset-0 rounded-none" />
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="text-2xl font-bold text-muted-foreground/60">
                {initials}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-medium">{project.name}</p>
              {project.readOnly && (
                <span className="shrink-0 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-500">
                  Read-only
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {getRelativeTime(project.updatedAt)}
            </p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant={"ghost"}
                size={"icon-xs"}
                className="opacity-0 group-hover:opacity-100"
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              onClick={(event) => event.stopPropagation()}
            >
              {!project.readOnly && (
                <DropdownMenuItem onClick={() => onRename(project.id)}>
                  <Pencil className="mr-2 size-4" />
                  Rename
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onDelete(project.id)}
              >
                <Trash className="mr-2 size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Card>
    </div>
  );
});
