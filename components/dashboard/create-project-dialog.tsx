"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Button } from "../ui/button";
import { MODELS, DEFAULT_MODEL_ID } from "@/lib/models";
import { useAppSelector } from "@/lib/store/hooks";
import { selectBudgetPlan } from "@/lib/store/slices/budgetSlice";
import { canUseModelTier } from "@/lib/plans";

export interface CreateProjectData {
  name: string;
  description?: string;
  model: string;
}

export interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateProjectData) => void;
}

export function CreateProjectDialog({
  open,
  onOpenChange,
  onSubmit,
}: CreateProjectDialogProps) {
  const userPlan = useAppSelector(selectBudgetPlan);
  const [name, setName] = useState("");
  const [model, setModel] = useState<string>(DEFAULT_MODEL_ID);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) return;

    onSubmit({ name: trimmedName, description: "", model });

    setName("");
    setModel(DEFAULT_MODEL_ID);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create New Project</DialogTitle>
          <DialogDescription>
            Choose a name and an AI model to get started
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-1">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="project-name"
              className="block text-sm font-medium leading-none"
            >
              Project Name
            </label>
            <Input
              id="project-name"
              placeholder="My awesome app"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="ai-model"
              className="block text-sm font-medium leading-none"
            >
              AI Model
            </label>
            <Select value={model} onValueChange={setModel}>
              <SelectTrigger id="ai-model" className="w-full">
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent>
                {MODELS.map((aiModel) => {
                  const locked = !canUseModelTier(userPlan, aiModel.tier);
                  return (
                    <SelectItem
                      key={aiModel.id}
                      value={aiModel.id}
                      disabled={locked}
                    >
                      {aiModel.id === DEFAULT_MODEL_ID
                        ? `${aiModel.name} (default)`
                        : locked
                          ? `${aiModel.name} (Paid)`
                          : aiModel.name}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim()}
              className="cursor-pointer"
            >
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
