import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ProjectMenu } from "./project-menu";
import { EditorTabs, EditorTabValue } from "./editor-tabs";
import { useTheme } from "../them-provider";
import DeviceToggle, { DeviceMode } from "./device-toggle";
import { cn } from "@/lib/utils";
import {
  Download,
  ExternalLink,
  Eye,
  Loader2,
  Lock,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
} from "@/components/icons";
import { Button } from "../ui/button";
import { UserButton } from "@clerk/nextjs";
import JSZip from "jszip";
import { toast } from "sonner";
import { UpgradePlanModal } from "./upgrade-plan-modal";
import { createCodeSandboxPreview } from "@/lib/codesandbox";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  selectActiveProjectId,
  selectActiveTab,
  selectMobilePanel,
  selectDeviceMode,
  selectIsChatOpen,
  selectViewingVersion,
  setActiveTab,
  setMobilePanel,
  setDeviceMode,
  toggleChat,
  setViewingVersion,
} from "@/lib/store/slices/editorSlice";
import {
  selectProjectById,
  selectProjectFiles,
} from "@/lib/store/slices/projectsSlice";
import {
  selectBudgetPlan,
} from "@/lib/store/slices/budgetSlice";

export interface EditorHeaderProps {
  projectName?: string;
  files?: Record<string, string>;
  activeTab?: EditorTabValue;
  onTabChange?: (tab: EditorTabValue) => void;
  mobilePanel?: "chat" | "content";
  onMobilePanelChange?: (panel: "chat" | "content") => void;
  projectId?: string;
  userPlan?: "free" | "pro" | "enterprise";
  currentVersion?: number;
  viewingVersion?: number | null;
  onBackToCurrent?: () => void;
  onRename?: (newName: string) => void;
  onDelete?: () => void;
  deviceMode?: DeviceMode;
  onDeviceModeChange?: (mode: DeviceMode) => void;
  isChatOpen?: boolean;
  onToggleChat?: () => void;
}

export const EditorHeader = ({
  projectId: propProjectId,
  projectName: propProjectName,
  files: propFiles,
  activeTab: propActiveTab,
  onMobilePanelChange: propOnMobilePanelChange,
  mobilePanel: propMobilePanel,
  onTabChange: propOnTabChange,
  deviceMode: propDeviceMode,
  onDeviceModeChange: propOnDeviceModeChange,
  currentVersion: propCurrentVersion,
  viewingVersion: propViewingVersion,
  onBackToCurrent: propOnBackToCurrent,
  userPlan: propUserPlan,
  onDelete = () => {},
  onRename = () => {},
  isChatOpen: propIsChatOpen,
  onToggleChat: propOnToggleChat,
}: EditorHeaderProps) => {
  const dispatch = useAppDispatch();
  const reduxActiveProjectId = useAppSelector(selectActiveProjectId);
  const projectId = propProjectId ?? reduxActiveProjectId ?? "";
  const reduxProject = useAppSelector((state) => selectProjectById(state, projectId));
  const reduxFiles = useAppSelector((state) => selectProjectFiles(state, projectId));
  const reduxActiveTab = useAppSelector(selectActiveTab);
  const reduxMobilePanel = useAppSelector(selectMobilePanel);
  const reduxDeviceMode = useAppSelector(selectDeviceMode);
  const reduxIsChatOpen = useAppSelector(selectIsChatOpen);
  const reduxViewingVersion = useAppSelector(selectViewingVersion);
  const reduxBudgetPlan = useAppSelector(selectBudgetPlan);

  const projectName = propProjectName ?? reduxProject?.name ?? "Untitled Project";
  const files = useMemo(() => propFiles ?? reduxFiles ?? {}, [propFiles, reduxFiles]);
  const activeTab = propActiveTab ?? reduxActiveTab;
  const mobilePanel = propMobilePanel ?? reduxMobilePanel;
  const deviceMode = propDeviceMode ?? reduxDeviceMode ?? "desktop";
  const isChatOpen = propIsChatOpen ?? reduxIsChatOpen;
  const viewingVersion = propViewingVersion !== undefined ? propViewingVersion : reduxViewingVersion;
  const currentVersion = propCurrentVersion ?? reduxProject?.currentVersion ?? 1;
  const userPlan = propUserPlan ?? reduxBudgetPlan;

  const onTabChange = propOnTabChange ?? ((tab: EditorTabValue) => dispatch(setActiveTab(tab)));
  const onMobilePanelChange = propOnMobilePanelChange ?? ((p: "chat" | "content") => dispatch(setMobilePanel(p)));
  const onDeviceModeChange = propOnDeviceModeChange ?? ((m: DeviceMode) => dispatch(setDeviceMode(m)));
  const onToggleChat = propOnToggleChat ?? (() => dispatch(toggleChat()));
  const onBackToCurrent = propOnBackToCurrent ?? (() => dispatch(setViewingVersion(null)));
  const { theme } = useTheme();
  const [isOpening, setIsOpening] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const checkSystemTheme = useCallback(() => {
    if (theme === "system" && typeof window !== "undefined") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  }, [theme]);

  const handleOpenPreview = useCallback(async () => {
    setIsOpening(true);
    try {
      if (files && Object.keys(files).length > 0) {
        const csb = await createCodeSandboxPreview(files, projectName);
        window.open(csb.previewUrl, "_blank", "noopener,noreferrer");
        toast.success("Live preview opened on csb.app!", {
          description: csb.previewUrl,
          action: {
            label: "Copy Link",
            onClick: () => {
              navigator.clipboard.writeText(csb.previewUrl);
              toast.success("Copied csb.app link to clipboard!");
            },
          },
        });
        return;
      }
      window.open(`/preview/${encodeURIComponent(projectId)}`, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.warn(
        "Could not generate csb.app preview, falling back to local preview:",
        err,
      );
      window.open(`/preview/${encodeURIComponent(projectId)}`, "_blank", "noopener,noreferrer");
    } finally {
      setIsOpening(false);
    }
  }, [files, projectName, projectId]);

  const handleExport = useCallback(async () => {
    if (userPlan !== "pro" && userPlan !== "enterprise") {
      setShowUpgradeModal(true);
      return;
    }

    if (!files || Object.keys(files).length === 0) {
      toast.error("No files available to export");
      return;
    }

    setIsExporting(true);
    try {
      const zip = new JSZip();

      for (const [path, content] of Object.entries(files)) {
        const relativePath = path.startsWith("/") ? path.slice(1) : path;
        if (
          !relativePath ||
          relativePath.includes("\\") ||
          relativePath.includes("\0") ||
          relativePath.split("/").some((seg) => seg === ".." || seg === ".")
        ) {
          continue;
        }
        zip.file(relativePath, content);
      }

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeName = (projectName || "project")
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "-");
      a.href = url;
      a.download = `${safeName}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success("Project downloaded as ZIP");
    } catch (err) {
      console.error("Export error:", err);
      toast.error("Failed to export project ZIP");
    } finally {
      setIsExporting(false);
    }
  }, [files, projectName, userPlan]);
  return (
    <header className="flex h-12 shrink-0 items-center border-b border-border bg-background px-1.5 sm:px-3">
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link
          href="/dashboard"
          className="shrink-0 transition-opacity duration-150 hover:opacity-80"
          aria-label="Go to dashboard"
        >
          <Image
            width={200}
            height={200}
            loading="eager"
            src={
              theme === "dark" || checkSystemTheme() === true
                ? "/logo-no-bg.svg"
                : "/logo-no-bg-black.svg"
            }
            alt="StoneWaves"
            className="size-8 sm:size-10"
          />
        </Link>

        {onToggleChat && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onToggleChat}
            className={cn(
              "size-7 sm:size-8 rounded-lg transition-colors cursor-pointer text-muted-foreground hover:text-foreground hover:bg-secondary",
              !isChatOpen && "text-primary bg-primary/10 hover:bg-primary/20",
            )}
            title={
              isChatOpen
                ? "Close chat panel (drag divider left or click)"
                : "Open chat panel"
            }
            aria-label={isChatOpen ? "Close chat panel" : "Open chat panel"}
          >
            {isChatOpen ? (
              <PanelLeftClose className="size-4" />
            ) : (
              <PanelLeftOpen className="size-4 text-primary" />
            )}
          </Button>
        )}

        <div className="flex flex-col">
          <ProjectMenu
            projectName={projectName}
            projectId={projectId}
            onDelete={onDelete}
            onRename={onRename}
          />
          <div className="hidden items-center gap-1.5 px-1.5 text-xs text-muted-foreground sm:flex">
            {viewingVersion == null ? (
              <span className="font-mono text-[11px] text-muted-foreground">
                v{currentVersion} (Latest)
              </span>
            ) : (
              <>
                <span className="font-mono text-[11px] font-medium text-amber-500">
                  v{viewingVersion}
                </span>
                <span className="text-[10px] text-muted-foreground/75">
                  (History)
                </span>
                {onBackToCurrent && (
                  <Button
                    size="xs"
                    variant="ghost"
                    className="h-5 px-1.5 text-[11px] text-primary hover:text-primary/80 cursor-pointer"
                    onClick={onBackToCurrent}
                  >
                    Back to latest
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="hidden md:block absolute left-1/2 -translate-x-1/2">
        <EditorTabs activeTab={activeTab} onTabChange={onTabChange} />
        <div className="mx-auto md:hidden">
          <div className="flex items-center gap-0.5 rounded-full bg-secondary/60 p-0.5">
            {/* Chat tab */}
            <button
              onClick={() => onMobilePanelChange("chat")}
              className={cn(
                "flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150",
                mobilePanel === "chat"
                  ? "bg-foreground text-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <MessageSquare className="size-3" />
              Chat
            </button>

            {/* Preview Tab */}
            <button
              onClick={() => {
                onTabChange("preview");
                onMobilePanelChange("content");
              }}
              className={cn(
                "flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150",
                mobilePanel === "content"
                  ? "bg-foreground text-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Eye className="size-3" />
              Preview
            </button>
          </div>
        </div>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        {activeTab === "preview" && (
          <div className="hidden md:flex items-center gap-1.5">
            <DeviceToggle
              deviceMode={deviceMode}
              onDeviceModeChange={onDeviceModeChange}
            />
          </div>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={handleOpenPreview}
          disabled={isOpening}
          className="gap-1.5 text-xs cursor-pointer"
          title="Open live preview in new tab"
        >
          {isOpening ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <ExternalLink className="hidden sm:inline" />
          )}
          <span className="hidden sm:inline">Preview</span>
        </Button>
        <Button
          className="gap-1.5 text-xs cursor-pointer"
          variant="outline"
          size="sm"
          onClick={handleExport}
          disabled={isExporting}
          title={
            userPlan === "pro" || userPlan === "enterprise"
              ? "Download project as ZIP"
              : "Upgrade to Pro to export source code"
          }
        >
          {isExporting ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : userPlan !== "pro" && userPlan !== "enterprise" ? (
            <Lock className="size-3.5 text-muted-foreground" />
          ) : (
            <Download className="size-3.5" />
          )}
          <span className="hidden sm:inline">Export</span>
        </Button>
        <UserButton
          afterSignOutUrl="/"
          appearance={{
            elements: {
              avatarBox: "size-6 sm:size-7",
            },
          }}
        />
      </div>

      <UpgradePlanModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
      />
    </header>
  );
};
