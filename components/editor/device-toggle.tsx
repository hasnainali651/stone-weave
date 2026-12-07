"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Monitor, Smartphone, TabletIcon } from "@/components/icons";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { selectDeviceMode, setDeviceMode } from "@/lib/store/slices/editorSlice";

export type DeviceMode = "desktop" | "tablet" | "phone";

export interface DeviceToggleProps {
  deviceMode?: DeviceMode;
  onDeviceModeChange?: (mode: DeviceMode) => void;
}

const DEVICES = [
  { mode: "desktop" as const, icon: Monitor, label: "Desktop" },
  { mode: "tablet" as const, icon: TabletIcon, label: "Tablet" },
  { mode: "phone" as const, icon: Smartphone, label: "Phone" },
] as const;

const DeviceToggle = ({
  deviceMode: propDeviceMode,
  onDeviceModeChange: propOnDeviceModeChange,
}: DeviceToggleProps) => {
  const dispatch = useAppDispatch();
  const reduxDeviceMode = useAppSelector(selectDeviceMode);

  const activeMode = propDeviceMode ?? reduxDeviceMode ?? "desktop";
  const handleModeChange = propOnDeviceModeChange ?? ((mode: DeviceMode) => dispatch(setDeviceMode(mode)));

  return (
    <div className="flex items-center gap-0.5 rounded-lg bg-secondary/60 p-0.5">
      {DEVICES.map((device) => {
        const isActive = activeMode === device.mode;
        return (
          <button
            key={device.mode}
            onClick={() => handleModeChange(device.mode)}
            title={device.label}
            aria-label={`Preview as ${device.label}`}
            className={cn(
              "flex cursor-pointer items-center justify-center rounded-md p-1.5 transition-all duration-150",
              isActive
                ? "bg-foreground text-background shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <device.icon className="size-3.5" />
          </button>
        );
      })}
    </div>
  );
};

export default DeviceToggle;
