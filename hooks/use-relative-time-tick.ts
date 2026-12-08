"use client";

import { useSyncExternalStore } from "react";

const TICK_INTERVAL_MS = 30_000;

let currentTick = 0;
let intervalId: number | null = null;
const listeners = new Set<() => void>();

function startTicker() {
  if (typeof window === "undefined" || intervalId !== null) return;
  intervalId = window.setInterval(() => {
    currentTick += 1;
    listeners.forEach((listener) => listener());
  }, TICK_INTERVAL_MS);
}

function stopTickerIfIdle() {
  if (listeners.size === 0 && intervalId !== null && typeof window !== "undefined") {
    window.clearInterval(intervalId);
    intervalId = null;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  startTicker();
  return () => {
    listeners.delete(listener);
    stopTickerIfIdle();
  };
}

function getSnapshot(): number {
  return currentTick;
}

function getServerSnapshot(): number {
  return 0;
}

/**
 * Shared 30-second ticker across all message footers so we never allocate
 * one interval timer per message in the chat list.
 */
export function useRelativeTimeTick(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function formatShortRelativeTime(
  timestamp: string,
  nowMs: number = Date.now(),
): string {
  const ts = new Date(timestamp).getTime();
  if (Number.isNaN(ts)) return "";
  const diffMs = Math.max(0, nowMs - ts);
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}
