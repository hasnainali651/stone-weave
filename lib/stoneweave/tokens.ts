/**
 * Design tokens as TypeScript. The CSS variables in styles/stoneweave.css are the runtime source;
 * this file mirrors them for places CSS cannot reach (canvas drawing, the styleguide page, tests).
 * If you change a value here, change it in the CSS too.
 */
export const colors = {
  bg: "#0a0a0a",
  bgDeep: "#04050a",
  fg: "#f2f2f2",
  mute: "#8c8c8c",
  dim: "#4d4d4d",
  blue: "#3d7bff",
  blueSoft: "#9db8ff",
  blueIce: "#cfdcff",
} as const;

export const colorRoles: { token: string; value: string; role: string }[] = [
  { token: "--sw-bg", value: colors.bg, role: "Page background" },
  { token: "--sw-bg-deep", value: colors.bgDeep, role: "Sky and canvas base" },
  { token: "--sw-fg", value: colors.fg, role: "Primary text, primary button" },
  { token: "--sw-mute", value: colors.mute, role: "Secondary text, labels" },
  { token: "--sw-dim", value: colors.dim, role: "Inactive and tertiary" },
  { token: "--sw-blue", value: colors.blue, role: "The one accent: light, active state, focus" },
  { token: "--sw-blue-soft", value: colors.blueSoft, role: "Lighter blue for highlights" },
  { token: "--sw-blue-ice", value: colors.blueIce, role: "Brightest blue, small details only" },
];

export const typeScale: { token: string; sample: string; spec: string }[] = [
  { token: "--sw-fs-display", sample: "Idea in. App out.", spec: "clamp(2.4rem, 6.4vw, 5.6rem) · 500 · uppercase · tracking .01em" },
  { token: "--sw-fs-title", sample: "Run it. Then look inside.", spec: "clamp(1.6rem, 3.4vw, 3rem) · 500 · uppercase · tracking .03em" },
  { token: "--sw-fs-section", sample: "Three ways to work.", spec: "clamp(1.8rem, 4vw, 3.4rem) · 500 · uppercase" },
  { token: "--sw-fs-mode", sample: "Agent", spec: "clamp(3rem, 7.4vw, 6.6rem) · 500 · tracking -.05em" },
  { token: "--sw-fs-lede", sample: "Describe the app and let StoneWeave build it.", spec: "clamp(1.15rem, 1.8vw, 1.5rem) · 400" },
  { token: "--sw-fs-body", sample: "One plain sentence becomes a full-stack app.", spec: "15px · 400 · muted" },
  { token: "--sw-fs-label", sample: "01 · DESCRIBE", spec: "12px mono · 500 · uppercase · tracking .16em" },
];

/** Scene-by-scene world settings used by the star field (index = scene). */
export const worldByScene = {
  /** Horizon glow strength. */
  glow: [0.5, 0.5, 0.55, 0.7, 0.55, 0.75, 1],
  /** Ground lights strength: they switch on when the app "runs" and shine at the end. */
  lights: [0, 0, 0, 0.7, 0.35, 0.25, 1],
  /** Flight direction: -1.4 means Rewind flies backwards. */
  direction: [1, 1, 1, 1, -1.4, 1, 1],
  /** Cruise speed. */
  speed: [1.3, 1.1, 1.7, 1.2, 1.7, 1.1, 0.8],
  /** Lane spread: "Own it" pulls the lanes into one bundle. */
  spread: [1, 1, 1.12, 1, 1.05, 0.5, 0.8],
  /** Opacity of the dark gradient behind the text. */
  scrim: [0.8, 0.85, 0.85, 0.95, 0.85, 0.85, 0.85],
} as const;
