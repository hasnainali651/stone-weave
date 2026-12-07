"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Plus, Trash, Info } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CreateProjectDialog,
  EmptyState,
  ProjectGrid,
} from "@/components/dashboard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  fetchProjectsThunk,
  fetchProjectFilesThunk,
  createProjectThunk,
  renameProjectOptimisticThunk,
  deleteProjectOptimisticThunk,
  selectAllProjects,
  selectProjectIds,
  selectProjectsLoading,
} from "@/lib/store/slices/projectsSlice";
import { Project } from "@/types/project";
import { showFriendlyError } from "@/lib/store/slices/uiErrorSlice";

const DashboardPage = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const dispatch = useAppDispatch();

  // Redux state selectors (zero prop drilling down the tree)
  const projects = useAppSelector(selectAllProjects);
  const projectIds = useAppSelector(selectProjectIds);
  const loading = useAppSelector(selectProjectsLoading);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  const loadProjects = useCallback(async () => {
    if (!getToken) return;
    await dispatch(fetchProjectsThunk(getToken));
  }, [dispatch, getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : "/dashboard";
      const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(currentPath)}`;
      router.replace(signInUrl);
      return;
    }
    loadProjects();
  }, [loadProjects, isLoaded, isSignedIn, router]);

  // Asynchronously fetch preview files for projects that don't have them yet
  useEffect(() => {
    if (projectIds.length === 0 || !getToken) return;
    for (const id of projectIds) {
      dispatch(fetchProjectFilesThunk({ projectId: id, getToken }));
    }
  }, [projectIds, dispatch, getToken]);

  const handleCreateProject = async (data: {
    name: string;
    model: string;
    description?: string;
  }) => {
    try {
      const created = (await dispatch(
        createProjectThunk({
          data: {
            name: data.name,
            model: data.model,
            description: data.description ?? "",
          },
          getToken,
        }),
      ).unwrap()) as Project;
      try {
        sessionStorage.setItem(
          `pendingPrompt:${created.id}`,
          data.description?.trim() || "",
        );
      } catch (err) {
        console.error("Failed to cache pending prompt:", err);
      }
      router.push(`/project/${created.id}`);
    } catch (err: any) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes("plan")) {
        setLimitError(message);
      }
    }
  };

  const handleRename = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    setRenameTarget(id);
    setRenameValue(target.name);
    setTimeout(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }, 50);
  };

  const confirmRename = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    const trimmed = renameValue.trim();
    const original = projects.find((p) => p.id === renameTarget)?.name;
    if (!trimmed || trimmed === original) {
      setRenameTarget(null);
      return;
    }

    const targetId = renameTarget;
    setRenameTarget(null);

    // Optimistic dispatch with automatic rollback and natural language error handling
    await dispatch(
      renameProjectOptimisticThunk({
        projectId: targetId,
        newName: trimmed,
        getToken,
      }),
    );
  };

  const handleDelete = (id: string) => {
    setDeleteTarget(id);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget;
    setDeleteTarget(null);

    // Optimistic delete with automatic rollback
    await dispatch(
      deleteProjectOptimisticThunk({
        projectId: targetId,
        getToken,
      }),
    );
  };

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <Skeleton className="h-20 w-full max-w-2xl rounded-2xl" />
      </div>
    );
  }

  const targetProjectForRename = projects.find((p) => p.id === renameTarget);
  const targetProjectForDelete = projects.find((p) => p.id === deleteTarget);

  return (
    <>
      {limitError !== null && (
        <div className="w-full h-12 flex justify-between px-4 items-center bg-blue-600/20 text-sm">
          <div className="flex flex-row items-center justify-center gap-2 text-stone-200">
            <Info size={16} />
            {limitError}
          </div>
          <button
            type="button"
            onClick={() => router.push("/pricing")}
            className="cursor-pointer bg-blue-600 hover:bg-blue-500 transition-colors text-white font-medium rounded py-1 px-3 flex items-center justify-center text-xs"
          >
            Upgrade Plan
          </button>
        </div>
      )}

      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-medium">My Projects</h1>
          <Button
            onClick={() => setDialogOpen(true)}
            className="gap-1 cursor-pointer"
          >
            <Plus className="size-4" />
            Create Project
          </Button>
        </div>

        {loading && projectIds.length === 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-60 rounded-xl" />
            ))}
          </div>
        ) : projectIds.length > 0 ? (
          <ProjectGrid
            onNewProject={() => setDialogOpen(true)}
            onRename={handleRename}
            onDelete={handleDelete}
          />
        ) : (
          <EmptyState onCreateProject={() => setDialogOpen(true)} />
        )}

        <CreateProjectDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSubmit={handleCreateProject}
        />

        <Dialog
          open={renameTarget !== null}
          onOpenChange={(open) => {
            if (!open) setRenameTarget(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rename Project</DialogTitle>
              <DialogDescription>
                Enter a new name for your project
              </DialogDescription>
            </DialogHeader>
            <Input
              ref={renameInputRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  confirmRename();
                }
                if (e.key === "Escape") {
                  setRenameTarget(null);
                }
              }}
              placeholder="Project name"
              maxLength={100}
              aria-label="Rename project"
            />
            <DialogFooter>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={confirmRename}
                disabled={
                  !renameValue.trim() ||
                  renameValue.trim() === targetProjectForRename?.name
                }
              >
                Rename
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Project</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently remove
                {targetProjectForDelete ? (
                  <span className="font-semibold ml-1">
                    "{targetProjectForDelete.name}"
                  </span>
                ) : (
                  " this project"
                )}{" "}
                and all of its code history. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                size="sm"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                size="sm"
                onClick={confirmDelete}
                variant="destructive"
              >
                <Trash className="size-4" />
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </>
  );
};

export default DashboardPage;
