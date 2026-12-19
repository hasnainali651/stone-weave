"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createStarField } from "@/lib/stoneweave/starfield";

/** The fixed full-screen background. Reads the smoothed scene value from `stageRef` every frame. */
export function StarField({ stageRef, reducedMotion }: { stageRef: RefObject<number>; reducedMotion: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const field = createStarField({ canvas, getStage: () => stageRef.current, reducedMotion });
    return () => field.destroy();
  }, [stageRef, reducedMotion]);
  return <canvas ref={ref} className="sw-canvas" aria-hidden="true" />;
}
