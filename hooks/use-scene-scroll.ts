"use client";

import { useCallback, useEffect, useRef } from "react";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export interface SceneScrollOptions {
  /** Number of locked scenes. The page spacer must be scenes x 100vh tall. */
  scenes: number;
  /** Set false while a full-screen menu is open: the lock steps aside. */
  enabled?: boolean;
  /** Reduced motion keeps the glide, only a bit shorter. The story still has to read as a story. */
  reducedMotion?: boolean;
}

/**
 * Scene lock: one scroll gesture moves exactly one scene (wheel, swipe, keys), with an eased glide.
 * Past the last scene the page scrolls normally. Also keeps two shared values for the visuals:
 *   rawRef    scrollY / innerHeight, unclamped
 *   smoothRef the same, clamped to 0..last and eased, so scenes cross-fade instead of jumping
 */
export function useSceneScroll({ scenes, enabled = true, reducedMotion = false }: SceneScrollOptions) {
  const last = scenes - 1;
  const rawRef = useRef(0);
  const smoothRef = useRef(0);
  const enabledRef = useRef(enabled);
  const lock = useRef({ tween: 0, until: 0, lastWheel: 0, lastAbs: 0, settle: 0 as ReturnType<typeof setTimeout> | 0, ty: null as number | null });

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const goTo = useCallback(
    (i: number, dur?: number) => {
      const vh = window.innerHeight, idx = clamp(Math.round(i), 0, last), target = idx * vh, from = window.scrollY;
      if (Math.abs(target - from) < 2) return;
      const d = dur ?? (reducedMotion ? 800 : 1150), t0 = performance.now(), s = lock.current;
      s.until = t0 + d + 350;
      cancelAnimationFrame(s.tween);
      const step = (now: number) => {
        const k = clamp((now - t0) / d);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        window.scrollTo(0, from + (target - from) * e);
        if (k < 1) s.tween = requestAnimationFrame(step);
      };
      s.tween = requestAnimationFrame(step);
    },
    [last, reducedMotion],
  );

  useEffect(() => {
    const s = lock.current;
    const vh = () => window.innerHeight;
    const end = () => last * vh();
    const cur = () => Math.round(window.scrollY / vh());

    const onWheel = (e: WheelEvent) => {
      if (!enabledRef.current || e.ctrlKey) return;
      const y = window.scrollY, d = e.deltaY, now = performance.now();
      if (Math.abs(d) < 3) return;
      // A fresh gesture starts after a pause or a clearly stronger flick; trackpad inertia is ignored.
      const fresh = now - s.lastWheel > 160 || Math.abs(d) > s.lastAbs + 10;
      s.lastWheel = now;
      s.lastAbs = Math.abs(d);
      if (y > end() + 2) return; // past the story: normal scrolling
      if (d > 0 && y >= end() - 2) return; // leaving the last scene downwards
      e.preventDefault();
      if (now < s.until || !fresh) return;
      goTo(cur() + (d > 0 ? 1 : -1));
    };
    const onTouchStart = (e: TouchEvent) => { s.ty = e.touches[0].clientY; };
    const onTouchMove = (e: TouchEvent) => {
      if (!enabledRef.current) return;
      const y = window.scrollY, dy = s.ty == null ? 0 : s.ty - e.touches[0].clientY;
      if (y > end() + 2 || (y >= end() - 2 && dy > 0)) return;
      if (e.cancelable) e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (s.ty == null || !enabledRef.current) return;
      const dy = s.ty - e.changedTouches[0].clientY, y = window.scrollY;
      s.ty = null;
      if (Math.abs(dy) < 40 || performance.now() < s.until || y > end() + 2 || (dy > 0 && y >= end() - 2)) return;
      goTo(cur() + (dy > 0 ? 1 : -1));
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!enabledRef.current || t?.closest("input,textarea,select")) return;
      const y = window.scrollY;
      let dir = 0;
      if (["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey && !t?.closest("button,a"))) dir = 1;
      else if (["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey)) dir = -1;
      else if (e.key === "Home") { e.preventDefault(); goTo(0); return; }
      else return;
      if (y > end() + 2 || (dir > 0 && y >= end() - 2)) return;
      e.preventDefault();
      if (performance.now() < s.until) return;
      goTo(cur() + dir);
    };
    // If a scroll ends between two scenes (scrollbar drag, anchor jump), settle onto the nearest one.
    const onScroll = () => {
      clearTimeout(s.settle || undefined);
      s.settle = setTimeout(() => {
        if (performance.now() < s.until) return;
        const y = window.scrollY;
        if (y < end() - 2 && Math.abs(y / vh() - Math.round(y / vh())) > 0.02) goTo(y / vh(), 650);
      }, 160);
    };
    const onResize = () => window.scrollTo(0, Math.min(cur(), last) * vh());

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    // shared, eased stage value
    smoothRef.current = clamp(window.scrollY / vh(), 0, last);
    let raf = 0;
    const loop = () => {
      const raw = window.scrollY / vh();
      rawRef.current = raw;
      smoothRef.current += (clamp(raw, 0, last) - smoothRef.current) * 0.1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(s.tween);
      clearTimeout(s.settle || undefined);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [goTo, last]);

  return { rawRef, smoothRef, goTo };
}
