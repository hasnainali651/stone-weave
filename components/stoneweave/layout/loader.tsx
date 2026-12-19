"use client";

import { useEffect, useRef, useState } from "react";
import { siteConfig } from "@/lib/stoneweave/site";

/**
 * Full-screen intro: counts to 100 while fonts load, then slides up and tells the page it is ready
 * (the first scene's headline only starts animating once ready is true).
 */
export function Loader({ reducedMotion, onDone }: { reducedMotion: boolean; onDone: () => void }) {
  const [pct, setPct] = useState(0);
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; }, [onDone]);

  useEffect(() => {
    const t0 = performance.now(), min = reducedMotion ? 0 : 1500;
    let fontsOk = false, raf = 0, timers: ReturnType<typeof setTimeout>[] = [];
    const fin = () => { fontsOk = true; };
    if (document.fonts?.ready) document.fonts.ready.then(fin, fin); else fin();
    timers.push(setTimeout(fin, 4000));
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / Math.max(1, min));
      const p = Math.round((fontsOk ? 1 : 0.92) * k * 100);
      setPct(p);
      if (p >= 100 && fontsOk) {
        timers.push(setTimeout(() => { setDone(true); doneRef.current(); }, reducedMotion ? 0 : 250));
        timers.push(setTimeout(() => setGone(true), 1400));
      } else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; };
  }, [reducedMotion]);

  if (gone) return null;
  const status = pct < 40 ? "Setting the thread" : pct < 100 ? "Weaving the thread" : "Ready to explore";
  return (
    <div className="sw-loader" data-done={done} aria-hidden="true">
      <div className="sw-mono"><span>{siteConfig.name}</span><span>Loading</span></div>
      <div>
        <div className="n">{pct}%</div>
        <i className="bar"><b style={{ transform: `scaleX(${pct / 100})` }} /></i>
        <div className="sw-mono" style={{ marginTop: 14 }}><span>{status}</span><span>Ready to explore</span></div>
      </div>
    </div>
  );
}
