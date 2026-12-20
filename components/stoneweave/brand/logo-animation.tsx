"use client";

import { useEffect, useId, useRef, type CSSProperties } from "react";
import "@/styles/stoneweave-logo.css";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { CENTER_POINTS, GEOM, GLYPH_D, LETTER_PATHS } from "@/lib/stoneweave/logo-data";
import type { LogoTone } from "./logo";

const CENTER_D = "M" + CENTER_POINTS.map(([x, y]) => `${x} ${y}`).join(" L");
const N = CENTER_POINTS.length;
const CX = 1022, CY = 1030, TH = GEOM.stroke, SW0 = 22;
const LANE_Y = [-1450, -800, -380, 430, 900, 1600] as const;
const LANE_LEN = [0.09, 0.14, 0.06, 0.11, 0.07, 0.12] as const;
const LANE_DELAY = [60, 0, 120, 40, 150, 90] as const;

/** Timeline in milliseconds. The whole intro lasts END; loop mode holds, rewinds and plays again. */
const T = {
  LINE: 600, REEL0: 500, REEL_DUR: 800, REEL_SPREAD: 500,
  THICK0: 1500, THICK: 700, SWAP: 2200,
  SHIFT0: 1800, SHIFT: 1100,
  LET0: 2250, LET_STEP: 70, LET: 800,
  TAG0: 3350, TAG: 800,
  FILL0: 2850, FILL: 1150,
  END: 4700,
  REWIND_SPEED: 3, PAUSE: 350,
} as const;

const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eoc = (x: number) => 1 - Math.pow(1 - x, 3);
const eob = (x: number, c: number) => 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const sHeight = 1.25 * GEOM.cap;
const sTop = -GEOM.cap / 2 - sHeight / 2;

export type SwLogoAnimationProps = {
  /** dark (default) for dark backgrounds, light for light ones, auto follows the OS. */
  tone?: LogoTone;
  /** Play again and again: hold, rewind, replay. Default true. Set false for a one-shot splash. */
  loop?: boolean;
  /** Seconds to hold the finished logo before the rewind in loop mode. Default 2.2. */
  holdSeconds?: number;
  /** Click or Enter replays the animation. Default true. */
  replayOnClick?: boolean;
  /** Line under the logo. `accent` is shown in blue. Pass null to hide it. */
  tagline?: { lead: string; accent?: string } | null;
  /** Width of the logo: any CSS length. Default clamp(240px, 80vw, 660px). */
  width?: string;
  /** Called once when the first play finishes (immediately with reduced motion). Useful for splash screens. */
  onComplete?: () => void;
  className?: string;
  style?: CSSProperties;
};

/**
 * The animated StoneWeave lockup. A thread flies across, is reeled into the S, thickens, a blue light
 * fills it, and the letters weave in from alternating sides. Every frame is driven from refs, so React
 * does not re-render while it plays. Server render and reduced motion show the finished logo.
 */
export function SwLogoAnimation({
  tone = "dark",
  loop = true,
  holdSeconds = 2.2,
  replayOnClick = true,
  tagline = { lead: "Prompt to", accent: "app" },
  width,
  onComplete,
  className,
  style,
}: SwLogoAnimationProps) {
  const id = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const playRef = useRef<() => void>(() => {});
  const doneRef = useRef(onComplete);
  useEffect(() => { doneRef.current = onComplete; }, [onComplete]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const $ = <E extends Element>(k: string) => root.querySelector<E>(`[data-sw="${k}"]`)!;
    const lk = $<SVGSVGElement>("lk"), all = $<SVGGElement>("all"), sGrp = $<SVGGElement>("sgrp");
    const thread = $<SVGPathElement>("thread"), glyph = $<SVGPathElement>("glyph"), headG = $<SVGGElement>("head");
    const sweepG = $<SVGGElement>("sweep"), flood = $<SVGPathElement>("flood"), spark = $<SVGPathElement>("spark");
    const lanesG = $<SVGGElement>("lanes"), tagT = root.querySelector<HTMLElement>('[data-sw="tag"]');
    const LG = Array.from(root.querySelectorAll<SVGGElement>('[data-sw="lg"]'));
    const lanePs = Array.from(lanesG.querySelectorAll<SVGPathElement>("path"));
    const headP = Array.from(headG.querySelectorAll<SVGPathElement>("path"));

    const finalD = CENTER_D;
    let lineD = "", P0: [number, number][] = [], dxMax = 0, lineHalf = 6000, lastD = "";
    const iron = `url(#${id}-iron)`;

    const measure = () => {
      const pxU = lk.getBoundingClientRect().width / GEOM.width;
      const upp = 1 / (pxU * GEOM.k);
      lineHalf = ((root.clientWidth / 2) + 60) * upp / 1.3;
      P0 = [];
      let d = "";
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1), x = CX + (s - 0.5) * 2 * lineHalf;
        P0.push([x, CY]);
        d += (i ? " L" : "M") + x.toFixed(0) + " " + CY;
      }
      lineD = d;
      headP.forEach((p) => p.setAttribute("d", lineD));
      lanePs.forEach((p, k) => p.setAttribute("d", `M${(CX - lineHalf).toFixed(0)} ${CY + LANE_Y[k]} L${(CX + lineHalf).toFixed(0)} ${CY + LANE_Y[k]}`));
      dxMax = GEOM.width / 2 - GEOM.sWidth / 2;
    };

    const morphD = (t: number) => {
      let d = "";
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1), dly = Math.abs(s - 0.5) * 2 * T.REEL_SPREAD;
        const k = eob(cl((t - T.REEL0 - dly) / T.REEL_DUR), 0.5);
        d += (i ? " L" : "M") + lerp(P0[i][0], CENTER_POINTS[i][0], k).toFixed(0) + " " + lerp(P0[i][1], CENTER_POINTS[i][1], k).toFixed(0);
      }
      return d;
    };
    const setD = (d: string) => { if (d !== lastD) { thread.setAttribute("d", d); lastD = d; } };

    const render = (t: number) => {
      // 1 · a thread flies across the frame
      const ea = eio(cl(t / T.LINE));
      const showThread = t < T.SWAP;
      thread.setAttribute("visibility", showThread ? "visible" : "hidden");
      glyph.setAttribute("visibility", showThread ? "hidden" : "visible");
      thread.style.strokeDashoffset = String(1 - ea);
      const headOn = t < T.LINE + 60 && t > 0;
      headG.setAttribute("visibility", headOn ? "visible" : "hidden");
      if (headOn) { headP[0].style.strokeDashoffset = String(0.16 - ea); headP[1].style.strokeDashoffset = String(0.05 - ea); }
      // 2 · it is reeled into the S, 3 · then thickens into the stroke of the logo
      if (showThread) {
        if (t <= T.REEL0) setD(lineD);
        else if (t >= T.REEL0 + T.REEL_SPREAD + T.REEL_DUR) setD(finalD);
        else setD(morphD(t));
        thread.setAttribute("stroke-width", lerp(SW0, TH, eob(cl((t - T.THICK0) / T.THICK), 1.1)).toFixed(1));
      }
      // the S pulls back while the lockup re-centres
      const sc = GEOM.k * lerp(1.3, 1, eoc(cl((t - T.THICK0) / 1300)));
      sGrp.setAttribute("transform", `translate(${(GEOM.sWidth / 2).toFixed(2)} ${(-GEOM.cap / 2).toFixed(2)}) scale(${sc.toFixed(5)}) translate(-${GEOM.sCentre} -${GEOM.sCentre})`);
      all.setAttribute("transform", `translate(${(dxMax * (1 - eio(cl((t - T.SHIFT0) / T.SHIFT)))).toFixed(2)} 0)`);
      // 4 · letters weave in, alternately from below and above
      for (let i = 0; i < LG.length; i++) {
        const p = cl((t - T.LET0 - i * T.LET_STEP) / T.LET);
        LG[i].setAttribute("transform", `translate(0 ${((i % 2 ? -1 : 1) * 900 * (1 - eob(p, 0.9))).toFixed(1)})`);
      }
      if (tagT) {
        const tp = cl((t - T.TAG0) / T.TAG);
        tagT.style.transform = `translateY(${((1 - eoc(tp)) * 260).toFixed(1)}%)`;
        tagT.style.letterSpacing = `${lerp(0.55, 0.3, eoc(tp)).toFixed(3)}em`;
      }
      // light lanes streak past at the start
      const lanesOn = t < 1500 && t > 0;
      lanesG.setAttribute("visibility", lanesOn ? "visible" : "hidden");
      if (lanesOn) for (let k = 0; k < lanePs.length; k++) {
        const u = cl((t - LANE_DELAY[k]) / 640), edge = (1 - Math.pow(1 - u, 2.4)) * (1 + LANE_LEN[k]);
        lanePs[k].style.strokeDashoffset = String(LANE_LEN[k] - edge);
      }
      // 5 · the steel fills the thread, led by a blue spark
      const fu = eio(cl((t - T.FILL0) / T.FILL));
      sweepG.setAttribute("visibility", fu > 0 ? "visible" : "hidden");
      flood.style.strokeDashoffset = String(1 - fu);
      const sparkOn = fu > 0 && fu < 1;
      spark.setAttribute("visibility", sparkOn ? "visible" : "hidden");
      if (sparkOn) spark.style.strokeDashoffset = String(0.05 - fu);
      glyph.style.fill = fu >= 1 ? iron : "";
    };

    measure();
    render(T.END);
    let reported = false;
    const report = () => { if (!reported) { reported = true; doneRef.current?.(); } };

    if (reduced) {
      playRef.current = () => { render(T.END); };
      report();
      return;
    }

    let mode: "play" | "hold" | "rew" | "pause" = "play", t0 = 0, cur = 0, holdAt = 0, rewAt = 0, pauseAt = 0, raf = 0, alive = true;
    const frame = (now: number) => {
      if (!alive) return;
      if (mode === "play") { cur = now - t0; if (cur >= T.END) { cur = T.END; mode = "hold"; holdAt = now; report(); } }
      else if (mode === "hold") { if (loop && now - holdAt >= holdSeconds * 1000) { mode = "rew"; rewAt = now; } }
      else if (mode === "rew") { cur = T.END - (now - rewAt) * T.REWIND_SPEED; if (cur <= 0) { cur = 0; mode = "pause"; pauseAt = now; } }
      else if (now - pauseAt >= T.PAUSE) { mode = "play"; t0 = now; }
      render(cur);
      if (mode !== "hold" || loop) raf = requestAnimationFrame(frame);
    };
    const play = () => {
      cancelAnimationFrame(raf);
      measure();
      mode = "play"; t0 = performance.now();
      raf = requestAnimationFrame(frame);
    };
    playRef.current = play;
    const ro = new ResizeObserver(() => { measure(); if (mode === "hold") render(T.END); });
    ro.observe(root);
    // wait for the tagline font so the first frame does not jump
    const ready = document.fonts?.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve();
    ready.then(() => { if (alive) play(); });
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); };
  }, [reduced, loop, holdSeconds, id]);

  const lastLead = tagline?.lead ?? "";
  return (
    <div
      ref={rootRef}
      className={["swl swl-anim", className].filter(Boolean).join(" ")}
      data-tone={tone}
      data-replay={replayOnClick}
      role={replayOnClick ? "button" : "img"}
      aria-label={replayOnClick ? "StoneWeave logo. Activate to replay the animation." : "StoneWeave"}
      tabIndex={replayOnClick ? 0 : undefined}
      onClick={replayOnClick ? () => playRef.current() : undefined}
      onKeyDown={replayOnClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); playRef.current(); } } : undefined}
      style={{ ...(width ? ({ "--swl-w": width } as CSSProperties) : null), ...style }}
    >
      <div className="swl-lock">
        <svg data-sw="lk" viewBox={GEOM.viewBox} aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-iron`} gradientUnits="userSpaceOnUse" x1="560" y1="470" x2="1490" y2="1590">
              <stop offset="0" style={{ stopColor: "var(--swl-b1)" }} />
              <stop offset=".55" style={{ stopColor: "var(--swl-b2)" }} />
              <stop offset="1" style={{ stopColor: "var(--swl-b3)" }} />
            </linearGradient>
            <linearGradient id={`${id}-tg`} gradientUnits="userSpaceOnUse" x1="0" y1="-694" x2="0" y2="0">
              <stop offset=".3" style={{ stopColor: "var(--swl-t1)" }} />
              <stop offset="1" style={{ stopColor: "var(--swl-t2)" }} />
            </linearGradient>
            <filter id={`${id}-bevel`} filterUnits="userSpaceOnUse" x="480" y="380" width="1100" height="1300" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceAlpha" stdDeviation="20" result="b" />
              <feDiffuseLighting in="b" surfaceScale="9" diffuseConstant="1.25" lightingColor="#fff" result="dif"><feDistantLight azimuth="225" elevation="56" /></feDiffuseLighting>
              <feComposite in="SourceGraphic" in2="dif" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="shaded" />
              <feSpecularLighting in="b" surfaceScale="9" specularConstant=".9" specularExponent="26" lightingColor="#fff" result="spec"><feDistantLight azimuth="225" elevation="45" /></feSpecularLighting>
              <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
              <feComposite in="shaded" in2="specIn" operator="arithmetic" k1="0" k2="1" k3=".5" k4="0" />
            </filter>
            <clipPath id={`${id}-band`}><rect x="-300" y="-722" width="6400" height="756" /></clipPath>
            <clipPath id={`${id}-glyph`}><path d={GLYPH_D} /></clipPath>
          </defs>
          <g data-sw="all">
            <g transform={`translate(${GEOM.lettersX} 0)`} clipPath={`url(#${id}-band)`}>
              {LETTER_PATHS.map((d, i) => (
                <g key={i} data-sw="lg" transform="translate(0 0)"><path d={d} fill={`url(#${id}-tg)`} /></g>
              ))}
            </g>
            <g data-sw="sgrp" transform={`translate(${GEOM.sWidth / 2} ${-GEOM.cap / 2}) scale(${GEOM.k}) translate(-${GEOM.sCentre} -${GEOM.sCentre})`}>
              <path data-sw="glyph" className="swl-base" d={GLYPH_D} style={{ fill: `url(#${id}-iron)` }} />
              <path data-sw="thread" d={CENTER_D} pathLength={1} fill="none" style={{ stroke: "var(--swl-fg)" }} strokeWidth={SW0} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={0} visibility="hidden" />
              <g data-sw="lanes" visibility="hidden">
                {LANE_Y.map((y, k) => (
                  <path key={y} d={`M${CX - 1500} ${CY + y} L${CX + 1500} ${CY + y}`} pathLength={1} fill="none" strokeLinecap="round" strokeWidth={12} strokeDasharray={`${LANE_LEN[k]} 3`} opacity={k % 3 === 1 ? 0.9 : 0.4} style={{ stroke: k % 3 === 1 ? "var(--swl-blue)" : "var(--swl-fg)" }} />
                ))}
              </g>
              <g data-sw="head" visibility="hidden">
                <path className="swl-blue" d="M0 0" pathLength={1} fill="none" strokeWidth={30} strokeLinecap="round" strokeDasharray="0.16 3" opacity={0.35} />
                <path className="swl-blue" d="M0 0" pathLength={1} fill="none" strokeWidth={44} strokeLinecap="round" strokeDasharray="0.05 3" />
              </g>
              <g filter={`url(#${id}-bevel)`}>
                <g data-sw="sweep" clipPath={`url(#${id}-glyph)`}>
                  <path data-sw="flood" d={CENTER_D} pathLength={1} fill="none" stroke={`url(#${id}-iron)`} strokeWidth={176} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 2" strokeDashoffset={0} />
                  <path data-sw="spark" className="swl-blue" d={CENTER_D} pathLength={1} fill="none" strokeWidth={150} strokeLinecap="round" strokeDasharray="0.05 3" strokeDashoffset={0.05} opacity={0.95} visibility="hidden" />
                </g>
              </g>
            </g>
          </g>
        </svg>
        {tagline && (
          <div className="swl-tag">
            <span data-sw="tag">{lastLead}{tagline.accent ? <> <em>{tagline.accent}</em></> : null}</span>
          </div>
        )}
      </div>
    </div>
  );
}
