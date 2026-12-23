import { cn } from "@/lib/utils";
import { ChatMode, ImageAttachment } from "@/types/chat";
import React, { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "../ui/button";
import { Plus, CornerDownLeft, X } from "@/components/icons";
import Image from "next/image";
import { toast } from "sonner";
import { ModelSelector } from "./model_selector";
import { ModeSelector } from "./mode-selector";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  selectChatMode,
  selectSelectedModelId,
  selectIsRateLimited,
  setChatMode,
  setSelectedModelId,
} from "@/lib/store/slices/editorSlice";
import { selectIsStreaming } from "@/lib/store/slices/chatSlice";
import {
  selectIsBudgetExhausted,
  selectBudgetPlan,
} from "@/lib/store/slices/budgetSlice";
import { normalizePlanId, type PlanId } from "@/lib/plans";
import { type LimestoneEffort } from "@/lib/models";

const MAX_IMAGES = 5;
/** Maximum image file size in bytes (4MB) */
const MAX_IMAGES_SIZE = 4 * 1024 * 1024;
/** Accepted image MIME types */
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export interface ChatInputProps {
  onSend: (message: string, images?: ImageAttachment[]) => void;
  onStop?: () => void;
  isStreaming?: boolean;
  supportsVision?: boolean;
  isRateLimited?: boolean;
  isBudgetExhausted?: boolean;
  selectedModelId?: string;
  onModelChange?: (modelId: string) => void;
  onEffortChange?: (effort: LimestoneEffort) => void;
  userPlan?: PlanId;
  mode?: ChatMode;
  onModeChange?: (mode: ChatMode) => void;
}

export function ChatInput({
  onSend,
  onStop,
  isStreaming: propIsStreaming,
  isRateLimited: propIsRateLimited,
  isBudgetExhausted: propIsBudgetExhausted,
  supportsVision,
  selectedModelId: propSelectedModelId,
  onModelChange: propOnModelChange,
  onEffortChange: propOnEffortChange,
  userPlan: propUserPlan,
  mode: propMode,
  onModeChange: propOnModeChange,
}: ChatInputProps) {
  const dispatch = useAppDispatch();
  const reduxIsStreaming = useAppSelector(selectIsStreaming);
  const reduxSelectedModelId = useAppSelector(selectSelectedModelId);
  const reduxChatMode = useAppSelector(selectChatMode);
  const reduxIsRateLimited = useAppSelector(selectIsRateLimited);
  const reduxIsBudgetExhausted = useAppSelector(selectIsBudgetExhausted);
  const reduxUserPlan = useAppSelector(selectBudgetPlan);

  const isStreaming = Boolean(propIsStreaming ?? reduxIsStreaming);
  const isRateLimited = Boolean(propIsRateLimited ?? reduxIsRateLimited);
  const isBudgetExhausted = Boolean(propIsBudgetExhausted ?? reduxIsBudgetExhausted);
  const selectedModelId = propSelectedModelId ?? reduxSelectedModelId;
  const userPlan = propUserPlan ?? reduxUserPlan;
  const mode = propMode ?? reduxChatMode;

  const handleModelChange = useCallback(
    (m: string) => {
      dispatch(setSelectedModelId(m));
      if (propOnModelChange) {
        propOnModelChange(m);
      }
    },
    [dispatch, propOnModelChange],
  );

  const handleModeChange = useCallback(
    (m: ChatMode) => {
      dispatch(setChatMode(m));
      if (propOnModeChange) {
        propOnModeChange(m);
      }
    },
    [dispatch, propOnModeChange],
  );

  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [attachedImage, setAttachedImage] = useState<ImageAttachment[]>([]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    if (!value) {
      textarea.style.height = "";
      return;
    }
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 144)}px`;
  }, [value]);

  const processFile = useCallback(
    async (file: File): Promise<ImageAttachment | null> => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error("Only PNG, JPEG, GIF, and WebP images are supported.");
        return null;
      }
      if (file.size > MAX_IMAGES_SIZE) {
        toast.error("Image must be under 4MB");
        return null;
      }

      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result as string;
          // Strip the "data:image/...;base64," prefix
          const base64 = dataUrl.split(",")[1];
          resolve({
            base64,
            mediaType: file.type,
            name: file.name,
          });
        };
        reader.onerror = () => {
          toast.error("Failed to read image file.");
          resolve(null);
        };
        reader.readAsDataURL(file);
      });
    },
    [],
  );

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const remaining = MAX_IMAGES - attachedImage.length;
      const filesToProcess = Array.from(files).slice(0, remaining);

      if (Array.from(files).length > remaining) {
        toast.error(`Maximum ${MAX_IMAGES} images per message.`);
      }

      const results = await Promise.all(filesToProcess.map(processFile));
      const valid = results.filter(Boolean) as ImageAttachment[];
      if (valid.length > 0) {
        setAttachedImage((prev) => [...prev, ...valid]);
      }
    },
    [attachedImage.length, processFile],
  );

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      if (!supportsVision) return;

      const imageFiles: File[] = [];
      for (const file of Array.from(event.dataTransfer.files)) {
        if (file.type.startsWith("image/")) {
          imageFiles.push(file);
        }
      }

      if (imageFiles.length > 0) {
        handleFiles(imageFiles);
      }
    },
    [supportsVision, handleFiles],
  );

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    // Require either text or an attached image to send
    if (
      (!trimmed && attachedImage.length === 0) ||
      isStreaming ||
      isBudgetExhausted ||
      isRateLimited
    ) {
      return;
    }

    onSend(
      trimmed || "Describe this image",
      attachedImage.length > 0 ? attachedImage : undefined,
    );
    setValue("");
    setAttachedImage([]);
  }, [
    value,
    attachedImage,
    isStreaming,
    isBudgetExhausted,
    isRateLimited,
    onSend,
  ]);

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        handleFiles(e.target.files);
        // Reset the input so the same file can be selected again
        e.target.value = "";
      }
    },
    [handleFiles],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      if (!supportsVision) return;

      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        handleFiles(imageFiles);
      }
    },
    [supportsVision, handleFiles],
  );

  const removeImage = useCallback((index: number) => {
    setAttachedImage((prev) => prev.filter((_, i) => i !== index));
  }, []);

  /**
   * Single derived reason why the input is disabled, eliminating implicit
   * state-machine logic from the boolean triple.
   */
  type InputDisabledReason = "streaming" | "rate_limited" | "budget_exhausted" | null;
  const disabledReason: InputDisabledReason = isStreaming
    ? "streaming"
    : isBudgetExhausted
      ? "budget_exhausted"
      : isRateLimited
        ? "rate_limited"
        : null;
  const isDisabled = disabledReason !== null;
  const hasContent = value.trim().length > 0 || attachedImage.length > 0;
  return (
    <div
      className="px-2.5 pb-2.5 pt-1 shrink-0 w-full"
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      <div
        className={cn(
          "flex flex-col rounded-xl border border-border/60 bg-muted/20 transition-all duration-150 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/10 shadow-2xs",
        )}
      >
        {attachedImage.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2.5">
            {attachedImage.map((img, index) => (
              <div
                key={index}
                className="group/thumb relative size-14 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-background"
              >
                <Image
                  width={100}
                  height={100}
                  loading="eager"
                  src={`data:${img.mediaType};base64,${img.base64}`}
                  alt={img.mediaType || "Attached Image"}
                  className="size-full object-cover"
                />
                <button
                  onClick={() => removeImage(index)}
                  className="absolute cursor-pointer -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-0 transition-opacity group-hover/thumb:opacity-100"
                >
                  <X className="size-2.5" />
                </button>
              </div>
            ))}

            {/* Image count indicator */}
            <span
              className={cn(
                "text-[10px] font-medium px-1",
                attachedImage.length >= MAX_IMAGES
                  ? "text-amber-500"
                  : "text-muted-foreground/60",
              )}
            >
              {attachedImage.length}/{MAX_IMAGES}
            </span>
          </div>
        )}

        <div className="flex flex-col overflow-hidden">
          <div className="flex items-start px-3 pt-2 pb-1">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/png,image/jpeg,image/gif,image/webp"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={(() => {
                // Placeholder driven by the single `disabledReason` discriminant
                switch (disabledReason) {
                  case "budget_exhausted":
                    return "You've run out of credits!";
                  case "rate_limited":
                    return "Rate limited - please wait a moment...";
                  case "streaming":
                    return mode === "plan"
                      ? "AI is creating the implementation plan..."
                      : mode === "ask"
                        ? "AI is explaining..."
                        : "AI is generating code...";
                  case null:
                    return mode === "plan"
                      ? "Describe the feature or architecture you want to plan..."
                      : mode === "ask"
                        ? "Ask a question, debug an issue, or ask for advice..."
                        : "Describe what you want to build or change...";
                }
              })()}
              disabled={isDisabled}
              rows={1}
              className={cn(
                "flex-1 resize-none bg-transparent text-[13px] sm:text-sm leading-snug placeholder:text-muted-foreground/50 focus:outline-none scrollbar-none",
                "min-h-[28px] max-h-36 py-0.5",
                isDisabled && "opacity-50 cursor-not-allowed",
              )}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 px-2 pb-1.5 pt-1 border-t border-border/20">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => fileInputRef.current?.click()}
                disabled={isDisabled || attachedImage.length >= MAX_IMAGES}
                className="size-7 shrink-0 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                title={
                  attachedImage.length >= MAX_IMAGES
                    ? `Maximum ${MAX_IMAGES} images attached`
                    : "Add images"
                }
              >
                <Plus className="size-3.5" />
              </Button>

              <ModeSelector
                mode={mode}
                onModeChange={handleModeChange}
                disabled={isStreaming}
              />

              <ModelSelector
                selectedModelId={selectedModelId}
                onModelChange={handleModelChange}
                onEffortChange={propOnEffortChange}
                userPlan={normalizePlanId(userPlan)}
                disabled={isStreaming}
              />
            </div>

            <Button
              type="button"
              size="icon-xs"
              variant={isStreaming && onStop ? "outline" : "ghost"}
              onClick={isStreaming && onStop ? onStop : handleSend}
              disabled={isStreaming && onStop ? false : !hasContent || isDisabled}
              aria-label={isStreaming && onStop ? "Stop generation" : "Send message"}
              title={isStreaming && onStop ? "Stop generation" : "Send message"}
              className={cn(
                "size-7 shrink-0 rounded-lg transition-all duration-150 shadow-xs ml-auto",
                isStreaming && onStop
                  ? "opacity-100 scale-100 cursor-pointer"
                  : hasContent && !isDisabled
                    ? "opacity-100 scale-100 cursor-pointer hover:bg-primary/90"
                    : "opacity-30 scale-95",
              )}
            >
              {isStreaming && onStop ? (
                <svg
                  viewBox="0 0 12 12"
                  fill="currentColor"
                  aria-hidden="true"
                  className="size-3"
                >
                  <rect x="2" y="2" width="8" height="8" rx="1.5" />
                </svg>
              ) : (
                <CornerDownLeft className="size-3.5" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
