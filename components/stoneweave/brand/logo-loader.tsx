import { useId, type CSSProperties } from "react";
import "@/styles/stoneweave-logo.css";
import { CENTER_POINTS, GLYPH_D } from "@/lib/stoneweave/logo-data";
import type { LogoTone } from "./logo";

const CENTER_D = "M" + CENTER_POINTS.map(([x, y]) => `${x} ${y}`).join(" L");
// Real polyline length, so the dashes need no pathLength normalisation.
const TOTAL = CENTER_POINTS.reduce((a, p, i, arr) => (i ? a + Math.hypot(p[0] - arr[i - 1][0], p[1] - arr[i - 1][1]) : 0), 0);
const GAP = TOTAL * 1.4;
const LAYERS = [
  { len: 0.2, w: 160, o: 0.16 },
  { len: 0.11, w: 150, o: 0.4 },
  { len: 0.04, w: 140, o: 1 },
] as const;

/**
 * Loader: the S in a dim tone with a blue light running along its thread.
 * Pure CSS animation, no JavaScript. With reduced motion the light rests on the thread.
 */
export function SwThreadLoader({ tone = "dark", size = 48, label = "Loading", className, style }: { tone?: LogoTone; size?: number | string; label?: string; className?: string; style?: CSSProperties }) {
  const id = useId().replace(/:/g, "");
  return (
    <span className={["swl swl-loader", className].filter(Boolean).join(" ")} data-tone={tone} role="status" aria-label={label} style={style}>
      <svg viewBox="522 420 1004 1208" style={{ height: size }} aria-hidden="true">
        <defs>
          <clipPath id={`${id}-clip`}><path d={GLYPH_D} /></clipPath>
        </defs>
        <path d={GLYPH_D} fill="var(--swl-fg)" opacity=".2" />
        <g clipPath={`url(#${id}-clip)`} className="swl-run">
          {LAYERS.map((l, i) => (
            <path
              key={i}
              d={CENTER_D}
              className="swl-blue"
              fill="none"
              strokeWidth={l.w}
              strokeLinecap="round"
              strokeDasharray={`${(l.len * TOTAL).toFixed(1)} ${GAP.toFixed(1)}`}
              strokeDashoffset={(l.len * TOTAL).toFixed(1)}
              opacity={l.o}
              style={{ "--a": (l.len * TOTAL).toFixed(1), "--b": (l.len * TOTAL - TOTAL * 1.25).toFixed(1), "--r": (l.len * TOTAL - TOTAL * 0.4).toFixed(1) } as CSSProperties}
            />
          ))}
        </g>
      </svg>
    </span>
  );
}
