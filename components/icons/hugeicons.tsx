import React from "react";
import {
  HugeiconsIcon,
  type HugeiconsProps,
  type IconSvgElement,
} from "@hugeicons/react";
import * as Hugeicons from "@hugeicons/core-free-icons";

export { HugeiconsIcon };
export type { HugeiconsProps, IconSvgElement };

export type IconProps = Omit<HugeiconsProps, "icon">;
export type HugeiconComponent = React.ForwardRefExoticComponent<
  IconProps & React.RefAttributes<SVGSVGElement>
>;

// Compatible type aliases for Lucide consumers
export type LucideIcon = HugeiconComponent;
export type LucideProps = IconProps;

export function createHugeicon(
  icon: IconSvgElement,
  displayName: string
): HugeiconComponent {
  const Component = React.forwardRef<SVGSVGElement, IconProps>(
    ({ size = 20, strokeWidth = 1.5, ...props }, ref) => (
      <HugeiconsIcon
        ref={ref}
        icon={icon}
        size={size}
        strokeWidth={strokeWidth}
        {...props}
      />
    )
  );
  Component.displayName = displayName;
  return Component;
}

export const AlertCircle = createHugeicon(Hugeicons.AlertCircleIcon, "AlertCircle");
export const AlertTriangle = createHugeicon(Hugeicons.TriangleAlertIcon, "AlertTriangle");
export const ArrowLeft = createHugeicon(Hugeicons.ArrowLeft01Icon, "ArrowLeft");
export const ArrowRight = createHugeicon(Hugeicons.ArrowRight01Icon, "ArrowRight");
export const ArrowUpRight = createHugeicon(Hugeicons.ArrowUpRight01Icon, "ArrowUpRight");
export const BarChart3 = createHugeicon(Hugeicons.BarChartIcon, "BarChart3");
export const Bot = createHugeicon(Hugeicons.BotIcon, "Bot");
export const BrainCircuit = createHugeicon(Hugeicons.BrainCircuitIcon, "BrainCircuit");
export const Briefcase = createHugeicon(Hugeicons.Briefcase01Icon, "Briefcase");
export const Calendar = createHugeicon(Hugeicons.Calendar01Icon, "Calendar");
export const Check = createHugeicon(Hugeicons.Tick01Icon, "Check");
export const CheckCircle2 = createHugeicon(Hugeicons.CheckmarkCircle01Icon, "CheckCircle2");
export const ChevronDown = createHugeicon(Hugeicons.ChevronDownIcon, "ChevronDown");
export const ChevronLeft = createHugeicon(Hugeicons.ChevronLeftIcon, "ChevronLeft");
export const ChevronRight = createHugeicon(Hugeicons.ChevronRightIcon, "ChevronRight");
export const ChevronUp = createHugeicon(Hugeicons.ChevronUpIcon, "ChevronUp");
export const Clock = createHugeicon(Hugeicons.Clock01Icon, "Clock");
export const Code2 = createHugeicon(Hugeicons.CodeIcon, "Code2");
export const Coins = createHugeicon(Hugeicons.Coins01Icon, "Coins");
export const Compass = createHugeicon(Hugeicons.Compass01Icon, "Compass");
export const Copy = createHugeicon(Hugeicons.Copy01Icon, "Copy");
export const CornerDownLeft = createHugeicon(Hugeicons.CornerDownLeftIcon, "CornerDownLeft");
export const CreditCard = createHugeicon(Hugeicons.CreditCardIcon, "CreditCard");
export const Crown = createHugeicon(Hugeicons.CrownIcon, "Crown");
export const Database = createHugeicon(Hugeicons.Database01Icon, "Database");
export const Download = createHugeicon(Hugeicons.Download01Icon, "Download");
export const Edit3 = createHugeicon(Hugeicons.PencilEdit01Icon, "Edit3");
export const ExternalLink = createHugeicon(Hugeicons.ExternalLinkIcon, "ExternalLink");
export const Eye = createHugeicon(Hugeicons.EyeIcon, "Eye");
export const FileCode = createHugeicon(Hugeicons.FileCodeIcon, "FileCode");
export const FileEdit = createHugeicon(Hugeicons.FileEditIcon, "FileEdit");
export const FilePlus = createHugeicon(Hugeicons.FilePlusIcon, "FilePlus");
export const FileText = createHugeicon(Hugeicons.FileTextIcon, "FileText");
export const FileX = createHugeicon(Hugeicons.FileXIcon, "FileX");
export const Folder = createHugeicon(Hugeicons.Folder01Icon, "Folder");
export const FolderOpen = createHugeicon(Hugeicons.FolderOpenIcon, "FolderOpen");
export const GitBranch = createHugeicon(Hugeicons.GitBranchIcon, "GitBranch");
export const GitCompare = createHugeicon(Hugeicons.GitCompareIcon, "GitCompare");
export const HelpCircle = createHugeicon(Hugeicons.HelpCircleIcon, "HelpCircle");
export const History = createHugeicon(Hugeicons.HistoryIcon, "History");
export const ImageOff = createHugeicon(Hugeicons.ImageOffIcon, "ImageOff");
export const Info = createHugeicon(Hugeicons.InformationCircleIcon, "Info");
export const Layers = createHugeicon(Hugeicons.Layers01Icon, "Layers");
export const LayoutDashboard = createHugeicon(Hugeicons.LayoutDashboardIcon, "LayoutDashboard");
export const Link = createHugeicon(Hugeicons.Link01Icon, "Link");
export const Loader2 = createHugeicon(Hugeicons.Loading01Icon, "Loader2");
export const Lock = createHugeicon(Hugeicons.LockIcon, "Lock");
export const Menu = createHugeicon(Hugeicons.Menu01Icon, "Menu");
export const MessageSquare = createHugeicon(Hugeicons.MessageSquareIcon, "MessageSquare");
export const MessageSquareQuote = createHugeicon(Hugeicons.MessageSquareQuoteIcon, "MessageSquareQuote");
export const Minus = createHugeicon(Hugeicons.MinusSignIcon, "Minus");
export const Monitor = createHugeicon(Hugeicons.MonitorIcon, "Monitor");
export const Moon = createHugeicon(Hugeicons.Moon01Icon, "Moon");
export const MoreHorizontal = createHugeicon(Hugeicons.MoreHorizontalIcon, "MoreHorizontal");
export const Palette = createHugeicon(Hugeicons.PaletteIcon, "Palette");
export const PanelLeftClose = createHugeicon(Hugeicons.PanelLeftCloseIcon, "PanelLeftClose");
export const PanelLeftOpen = createHugeicon(Hugeicons.PanelLeftOpenIcon, "PanelLeftOpen");
export const Paperclip = createHugeicon(Hugeicons.PaperclipIcon, "Paperclip");
export const Pencil = createHugeicon(Hugeicons.PencilEdit01Icon, "Pencil");
export const Play = createHugeicon(Hugeicons.PlayIcon, "Play");
export const Plus = createHugeicon(Hugeicons.PlusSignIcon, "Plus");
export const RefreshCw = createHugeicon(Hugeicons.RefreshCwIcon, "RefreshCw");
export const Rocket = createHugeicon(Hugeicons.Rocket01Icon, "Rocket");
export const RotateCcw = createHugeicon(Hugeicons.RotateCcwIcon, "RotateCcw");
export const Server = createHugeicon(Hugeicons.ServerIcon, "Server");
export const Settings = createHugeicon(Hugeicons.Settings01Icon, "Settings");
export const Shield = createHugeicon(Hugeicons.Shield01Icon, "Shield");
export const Sliders = createHugeicon(Hugeicons.SlidersHorizontalIcon, "Sliders");
export const Smartphone = createHugeicon(Hugeicons.SmartPhone01Icon, "Smartphone");
export const Sparkles = createHugeicon(Hugeicons.SparklesIcon, "Sparkles");
export const Sun = createHugeicon(Hugeicons.Sun01Icon, "Sun");
export const Tablet = createHugeicon(Hugeicons.Tablet01Icon, "Tablet");
export const Terminal = createHugeicon(Hugeicons.ComputerTerminal01Icon, "Terminal");
export const ThumbsDown = createHugeicon(Hugeicons.ThumbsDownIcon, "ThumbsDown");
export const ThumbsUp = createHugeicon(Hugeicons.ThumbsUpIcon, "ThumbsUp");
export const Trash = createHugeicon(Hugeicons.Delete01Icon, "Trash");
export const Trash2 = createHugeicon(Hugeicons.Delete02Icon, "Trash2");
export const User = createHugeicon(Hugeicons.UserIcon, "User");
export const Users = createHugeicon(Hugeicons.UserMultipleIcon, "Users");
export const Wrench = createHugeicon(Hugeicons.Wrench01Icon, "Wrench");
export const X = createHugeicon(Hugeicons.Cancel01Icon, "X");
export const Zap = createHugeicon(Hugeicons.FlashIcon, "Zap");

// --- "...Icon"-suffixed aliases ---
export const ArrowLeftIcon = ArrowLeft;
export const CheckIcon = Check;
export const ChevronDownIcon = ChevronDown;
export const ChevronRightIcon = ChevronRight;
export const ChevronUpIcon = ChevronUp;
export const LinkIcon = Link;
export const TabletIcon = Tablet;
export const XIcon = X;
