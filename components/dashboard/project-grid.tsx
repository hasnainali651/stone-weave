"use client";

import React from "react";
import { Card } from "../ui/card";
import { Plus } from "@/components/icons";
import { ProjectCard } from "./project-card";
import { useAppSelector } from "@/lib/store/hooks";
import { selectProjectIds } from "@/lib/store/slices/projectsSlice";

export interface ProjectGridProps {
  onNewProject: () => void;
  onRename: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ProjectGrid({
  onNewProject,
  onRename,
  onDelete,
}: ProjectGridProps) {
  // Reads only the array of IDs; stable reference prevents full grid re-renders
  const projectIds = useAppSelector(selectProjectIds);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <Card
        className="flex h-full cursor-pointer items-center justify-center gap-2 border-dashed transition-all duration-150 hover:brightness-[1.08]"
        onClick={onNewProject}
      >
        <Plus className="size-5 text-muted-foreground" />
        <span className="text-sm font-medium text-muted-foreground">
          New Project
        </span>
      </Card>
      {projectIds.map((id) => (
        <ProjectCard
          key={id}
          projectId={id}
          onRename={onRename}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
