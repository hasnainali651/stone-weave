"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { KineticText } from "../ui/kinetic-text";
import { worldByScene } from "@/lib/stoneweave/tokens";
import type { SceneData } from "@/lib/stoneweave/site";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const keyframe = (arr: readonly number[], S: number) => {
  const i = Math.min(arr.length - 2, Math.max(0, Math.floor(S)));
  return arr[i] + (arr[i + 1] - arr[i]) * (S - i);
};

interface Props {
  scenes: SceneData[];
  smoothRef: RefObject<number>;
  rawRef: RefObject<number>;
  /** False until the loader has finished: headlines wait for it. */
  ready: boolean;
  onActive: (index: number) => void;
  /** Extra content for a scene: "before" sits above the supporting line (typed prompt), "after" below it (buttons). */
  renderExtra?: (index: number, slot: "before" | "after") => ReactNode;
}

/**
 * The seven locked scenes. Renders the scroll spacer (scenes x 100vh) and a fixed layer where each scene
 * cross-fades by distance from the current stage. Per-frame work happens on DOM nodes directly,
 * so scrolling never re-renders React.
 */
export function SceneStage({ scenes, smoothRef, rawRef, ready, onActive, renderExtra }: Props) {
  const last = scenes.length - 1;
  const els = useRef<(HTMLElement | null)[]>([]);
  const scrim = useRef<HTMLDivElement>(null);
  const readyRef = useRef(ready);
  const activeCb = useRef(onActive);
  useEffect(() => { readyRef.current = ready; activeCb.current = onActive; });

  useEffect(() => {
    const root = scrim.current?.closest<HTMLElement>(".sw-root");
    let raf = 0, active = -1;
    const frame = () => {
      const sm = smoothRef.current, raw = rawRef.current, fade = 1 - clamp((raw - last) * 2.2);
      els.current.forEach((el, i) => {
        if (!el) return;
        const d = sm - i, a = clamp(1 - Math.abs(d) * 2.4) * (i === last ? fade : 1);
        el.style.opacity = String(a);
        el.style.visibility = a > 0.02 ? "visible" : "hidden";
        el.style.transform = `translateY(${-d * 30}px)`;
        el.dataset.in = String(readyRef.current && Math.abs(d) < 0.36 && fade > 0.3);
      });
      if (scrim.current) scrim.current.style.opacity = String(keyframe(worldByScene.scrim, sm) * fade);
      const n = Math.round(sm);
      if (n !== active) { active = n; activeCb.current(n); }
      if (root) {
        root.style.setProperty("--sw-fade", String(fade));
        root.style.setProperty("--sw-hint", raw > 0.05 || !readyRef.current ? "0" : "1");
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [smoothRef, rawRef, last]);

  return (
    <>
      <div className="sw-stages" style={{ height: `${scenes.length * 100}vh` }} />
      <div className="sw-scrim" ref={scrim} />
      <div className="sw-ui">
        {scenes.map((s, i) => (
          <section key={s.id} className="sw-scene" ref={(el) => { els.current[i] = el; }} aria-label={s.label}>
            <div className="sw-wrap">
              <div className="sw-tx">
                <div className="sw-eyebrow">{s.eyebrow}</div>
                <KineticText as={i === 0 ? "h1" : "h2"} text={s.title} className={i === 0 ? "sw-display" : "sw-title"} />
                {renderExtra?.(i, "before")}
                {s.body && <p className="sw-fade">{s.body}</p>}
                {renderExtra?.(i, "after")}
              </div>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
