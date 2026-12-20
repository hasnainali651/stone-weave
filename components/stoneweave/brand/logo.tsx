import { useId, type CSSProperties } from "react";
import "@/styles/stoneweave-logo.css";
import { GEOM, GLYPH_D, LETTER_PATHS } from "@/lib/stoneweave/logo-data";

export type LogoTone = "dark" | "light" | "auto";

type BaseProps = {
  /** dark = for dark backgrounds (default), light = for light backgrounds, auto = follows the OS / data-theme. */
  tone?: LogoTone;
  /** Flat single-colour version that takes its colour from CSS `color`. Use where a gradient is not wanted (print, tiny sizes). */
  mono?: boolean;
  /** Soft bevel on the S. Ignored when `mono` is set. */
  bevel?: boolean;
  /** CSS height of the artwork, for example 40 or "2.5rem". Width follows the artwork. */
  height?: number | string;
  className?: string;
  style?: CSSProperties;
  /** Accessible name. Pass "" when the logo sits next to the same text. */
  title?: string;
};

/** Shared gradients and bevel filter. `id` keeps several logos on one page from clashing. */
function Defs({ id, bevel }: { id: string; bevel: boolean }) {
  return (
    <defs>
      <linearGradient
        id={`${id}-s`}
        gradientUnits="userSpaceOnUse"
        x1="560"
        y1="470"
        x2="1490"
        y2="1590"
      >
        <stop offset="0" style={{ stopColor: "var(--swl-b1)" }} />
        <stop offset=".55" style={{ stopColor: "var(--swl-b2)" }} />
        <stop offset="1" style={{ stopColor: "var(--swl-b3)" }} />
      </linearGradient>
      <linearGradient
        id={`${id}-t`}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1="-694"
        x2="0"
        y2="0"
      >
        <stop offset=".3" style={{ stopColor: "var(--swl-t1)" }} />
        <stop offset="1" style={{ stopColor: "var(--swl-t2)" }} />
      </linearGradient>
      {bevel && (
        <filter
          id={`${id}-bevel`}
          filterUnits="userSpaceOnUse"
          x="480"
          y="380"
          width="1100"
          height="1300"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur in="SourceAlpha" stdDeviation="20" result="b" />
          <feDiffuseLighting
            in="b"
            surfaceScale="9"
            diffuseConstant="1.25"
            lightingColor="#fff"
            result="dif"
          >
            <feDistantLight azimuth="225" elevation="56" />
          </feDiffuseLighting>
          <feComposite
            in="SourceGraphic"
            in2="dif"
            operator="arithmetic"
            k1="1"
            k2="0"
            k3="0"
            k4="0"
            result="shaded"
          />
          <feSpecularLighting
            in="b"
            surfaceScale="9"
            specularConstant=".9"
            specularExponent="26"
            lightingColor="#fff"
            result="spec"
          >
            <feDistantLight azimuth="225" elevation="45" />
          </feSpecularLighting>
          <feComposite
            in="spec"
            in2="SourceAlpha"
            operator="in"
            result="specIn"
          />
          <feComposite
            in="shaded"
            in2="specIn"
            operator="arithmetic"
            k1="0"
            k2="1"
            k3=".5"
            k4="0"
          />
        </filter>
      )}
    </defs>
  );
}

const sHeight = 1.25 * GEOM.cap;
const sTop = -GEOM.cap / 2 - sHeight / 2;

/** The full lockup: thread S plus the outlined "toneWeave". Static, server-renderable. */
export function SwLogo({
  tone = "dark",
  mono = false,
  bevel = true,
  height,
  className,
  style,
  title = "StoneWeave",
}: BaseProps) {
  const id = useId().replace(/:/g, "");
  const useBevel = bevel && !mono;
  return (
    <svg
      className={["swl swl-logo", className].filter(Boolean).join(" ")}
      data-tone={tone}
      viewBox={GEOM.viewBox}
      style={{ height, ...style }}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      {!mono && <Defs id={id} bevel={useBevel} />}
      <g
        transform={`translate(0 ${sTop}) scale(${GEOM.k}) translate(-552 -450)`}
      >
        <path
          d={GLYPH_D}
          className={mono ? "swl-mono-fill" : undefined}
          fill={mono ? undefined : `url(#${id}-s)`}
          filter={useBevel ? `url(#${id}-bevel)` : undefined}
        />
      </g>
      <g
        transform={`translate(${GEOM.lettersX} 0)`}
        className={mono ? "swl-mono-fill" : undefined}
        fill={mono ? undefined : `url(#${id}-t)`}
      >
        {LETTER_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** The S on its own: navigation, avatars, favicons. */
export function SwMark({
  tone = "dark",
  mono = false,
  bevel = true,
  height,
  className,
  style,
  title = "StoneWeave",
}: BaseProps) {
  const id = useId().replace(/:/g, "");
  const useBevel = bevel && !mono;
  return (
    <svg
      className={["swl swl-mark", className].filter(Boolean).join(" ")}
      data-tone={tone}
      viewBox="522 420 1004 1208"
      style={{ height, ...style }}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      {!mono && <Defs id={id} bevel={useBevel} />}
      <path
        d={GLYPH_D}
        className={mono ? "swl-mono-fill" : undefined}
        fill={mono ? undefined : `url(#${id}-s)`}
        filter={useBevel ? `url(#${id}-bevel)` : undefined}
      />
    </svg>
  );
}
