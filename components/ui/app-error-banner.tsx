"use client";

import React, { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  selectActiveFriendlyErrors,
  dismissFriendlyError,
  FriendlyError,
} from "@/lib/store/slices/uiErrorSlice";
import { AlertCircle, AlertTriangle, Info, X, ChevronDown, ChevronUp } from "@/components/icons";

function ErrorCard({ item }: { item: FriendlyError }) {
  const dispatch = useAppDispatch();
  const [showDetails, setShowDetails] = useState(false);

  const getBorderAndBg = () => {
    switch (item.severity) {
      case "warning":
        return "border-amber-500/30 bg-amber-950/40 text-amber-200";
      case "info":
        return "border-blue-500/30 bg-blue-950/40 text-blue-200";
      default:
        return "border-red-500/30 bg-red-950/40 text-red-200";
    }
  };

  const getIcon = () => {
    switch (item.severity) {
      case "warning":
        return <AlertTriangle className="size-5 text-amber-400 shrink-0 mt-0.5" />;
      case "info":
        return <Info className="size-5 text-blue-400 shrink-0 mt-0.5" />;
      default:
        return <AlertCircle className="size-5 text-red-400 shrink-0 mt-0.5" />;
    }
  };

  return (
    <div
      role="alert"
      className={`relative w-full rounded-xl border p-4 shadow-lg backdrop-blur-md transition-all duration-200 ${getBorderAndBg()}`}
    >
      <div className="flex items-start gap-3">
        {getIcon()}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold tracking-wide text-foreground">
              {item.title}
            </h4>
            <button
              onClick={() => dispatch(dismissFriendlyError(item.id))}
              aria-label="Dismiss error notification"
              className="rounded-lg p-1 text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground/90">
            {item.friendlyMessage}
          </p>

          {item.technicalDetails && (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => setShowDetails(!showDetails)}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>{showDetails ? "Hide technical diagnostic" : "Show technical diagnostic"}</span>
                {showDetails ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
              </button>
              {showDetails && (
                <div className="mt-2 rounded-lg bg-black/60 p-2.5 font-mono text-xs text-red-300 overflow-x-auto border border-white/5">
                  {item.technicalDetails}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AppErrorBanner() {
  const errors = useAppSelector(selectActiveFriendlyErrors);

  if (!errors || errors.length === 0) return null;

  return (
    <aside
      aria-label="Application notifications and alerts"
      className="fixed bottom-6 right-6 z-50 flex max-w-lg w-full flex-col gap-2.5 px-4 pointer-events-auto"
    >
      {errors.map((item) => (
        <ErrorCard key={item.id} item={item} />
      ))}
    </aside>
  );
}
