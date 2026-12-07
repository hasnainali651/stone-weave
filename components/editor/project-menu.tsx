"use client";

import {
  ArrowLeft,
  Check,
  ChevronDown,
  HelpCircle,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Settings,
  Sun,
  Trash2,
} from "@/components/icons";
import { Badge } from "../ui/badge";
import { Theme, useTheme } from "../them-provider";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import Image from "next/image";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/lib/store/hooks";
import { selectBudgetPlan } from "@/lib/store/slices/budgetSlice";

export interface ProjectMenuProps {
  projectName: string;
  projectId: string;
  onRename: (newName: string) => void;
  onDelete: () => void;
}

const THEM_OPTIONS: { value: Theme; label: string; icon: typeof Moon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function ProjectMenuInner({
  projectName,
  onDelete,
  onRename,
}: ProjectMenuProps) {
  const { user } = useUser();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  // Read plan from Redux store
  const userPlan = useAppSelector(selectBudgetPlan);

  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(projectName);

  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isRenameOpen) return;
    const timer = setTimeout(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }, 50);
    return () => clearTimeout(timer);
  }, [isRenameOpen]);

  useEffect(() => {
    setRenameValue(projectName);
  }, [projectName]);

  const handleDeleteConfirm = useCallback(() => {
    onDelete();
    setIsDeleteOpen(false);
  }, [onDelete]);

  const handleRenameConfirm = useCallback(() => {
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== projectName) {
      onRename(trimmed);
    }
    setIsRenameOpen(false);
  }, [renameValue, projectName, onRename]);

  function handleRenamekeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      handleRenameConfirm();
    }
    if (event.key === "Escape") {
      setIsRenameOpen(false);
    }
  }

  const planLabel = useMemo(
    () => userPlan.charAt(0).toUpperCase() + userPlan.slice(1),
    [userPlan],
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex cursor-pointer items-center gap-1 rounded-md py-0.5 px-2 transition-colors duration-150 hover:bg-accent/50 sm:px-1.5">
            <span className="truncate text-sm font-medium sm:max-w-45 sm:text-base">
              {projectName === "" ? "Untitled Project" : projectName}
            </span>
            <ChevronDown className="size-3 text-muted-foreground sm:size-3.5" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => router.push("/dashboard")}
          >
            <ArrowLeft className="mr-2 size-4" />
            Go to Dashboard
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <div className="flex items-center gap-3 px-2 py-1">
            {user?.imageUrl ? (
              <div className="relative h-8 w-8 overflow-hidden rounded-full">
                <Image
                  src={user.imageUrl}
                  alt={user.firstName ?? "User avatar"}
                  fill
                  sizes="32px"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="h-8 w-8 rounded-full bg-secondary" />
            )}

            <div className="flex flex-col gap-1">
              <span className="text-sm">{user?.firstName ?? "User"}</span>
              <Badge
                variant="default"
                className=" rounded-sm text-center uppercase text-[10px]"
              >
                {planLabel}
              </Badge>
            </div>
          </div>

          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => router.push("/settings")}
          >
            <Settings className="mr-2 size-4" />
            Settings
          </DropdownMenuItem>

          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => {
              setRenameValue(projectName);
              setIsRenameOpen(true);
            }}
          >
            <Pencil className="mr-2 size-4" />
            Rename Project
          </DropdownMenuItem>

          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="cursor-pointer">
              <Palette className="mr-2 size-4" />
              Appearance
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {THEM_OPTIONS.map((option) => (
                <DropdownMenuItem
                  className="cursor-pointer"
                  key={option.value}
                  onClick={() => setTheme(option.value)}
                >
                  <option.icon className="mr-2 size-4" />
                  {option.label}
                  {theme === option.value && (
                    <Check className="ml-auto size-3.5 text-primary" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setIsDeleteOpen(true)}
            className="cursor-pointer text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 size-4" />
            Delete Project
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => router.push("/help")}
          >
            <HelpCircle className="mr-2 size-4" />
            Help
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isRenameOpen} onOpenChange={setIsRenameOpen}>
        <DialogContent className="sm:max-w-100">
          <DialogHeader>
            <DialogTitle>Rename Project</DialogTitle>
            <DialogDescription>
              Enter a new name for your project.
            </DialogDescription>
          </DialogHeader>
          <Input
            ref={renameInputRef}
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            onKeyDown={handleRenamekeyDown}
            placeholder="Project Name"
            maxLength={100}
          />

          <DialogFooter>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsRenameOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleRenameConfirm}
              disabled={
                !renameValue?.trim() || renameValue.trim() === projectName
              }
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              This will parmanently{" "}
              <strong className="mr-1">{projectName}</strong> and all it&apos;s
              files, versions, and chat history. This action cann&apos;t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export const ProjectMenu = memo(ProjectMenuInner);
