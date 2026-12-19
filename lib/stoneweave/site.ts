/**
 * Single source of truth for the landing page: links, navigation and every line of copy.
 * Change links and words here; the components never hard-code them.
 *
 * Copy rule: only say things the product really does (see DESIGN.md, "Content").
 */

export const siteConfig = {
  name: "StoneWeave",
  tagline: "Autonomous AI web application builder.",
  year: 2026,
  /** TODO: replace with your real routes. These match the routes that exist in the repo today. */
  links: {
    studio: "/dashboard",
    pricing: "/pricing",
    signIn: "/sign-in",
    signUp: "/sign-up",
  },
} as const;

/** `scene` jumps to a locked scene (0-based). `section` scrolls to an element id below the story. */
export interface NavLink {
  label: string;
  scene?: number;
  section?: string;
}

export const navLinks: NavLink[] = [
  { label: "How it works", scene: 1 },
  { label: "Why", section: "sw-why" },
  { label: "Modes", section: "sw-modes" },
  { label: "Start", section: "sw-start" },
];

export interface SceneData {
  id: string;
  /** Short name shown in the bottom bar, e.g. "Describe". */
  label: string;
  /** Small mono label above the title. */
  eyebrow: string;
  /** Title. Use \n for a forced line break. */
  title: string;
  /** One short supporting line (optional). */
  body?: string;
}

/** The story: seven scenes. The page locks to one scene per scroll gesture. */
export const scenes: SceneData[] = [
  {
    id: "intro",
    label: "Intro",
    eyebrow: "Autonomous AI web app builder",
    title: "Idea in.\nApp out.",
    body: "One plain sentence becomes a full-stack app you can run, inspect and keep.",
  },
  {
    id: "describe",
    label: "Describe",
    eyebrow: "01 · Describe",
    title: "Weave a sentence into a plan.",
    body: "Your sentence becomes a plan, and the plan starts to take shape.",
  },
  {
    id: "generate",
    label: "Generate",
    eyebrow: "02 · Generate",
    title: "One idea. Many real files.",
    body: "Layout, routes, components and state come out together, as real project files.",
  },
  {
    id: "preview",
    label: "Preview",
    eyebrow: "03 · Preview",
    title: "Run it. Then look inside.",
    body: "It runs in your browser while you work, and you can open the code behind it at any time.",
  },
  {
    id: "rewind",
    label: "Rewind",
    eyebrow: "04 · Rewind",
    title: "Every version has a way back.",
    body: "Every prompt is saved as a snapshot, so you can restore any earlier version.",
  },
  {
    id: "own",
    label: "Own it",
    eyebrow: "05 · Own it",
    title: "No black box. Just your code.",
    body: "Export your whole project in one click. Standard code, nothing proprietary, and you can take it anywhere.",
  },
  {
    id: "name",
    label: "Everything",
    eyebrow: "The idea behind the name",
    title: "Strong like stone.\nFlexible like thread.",
    body: "Typed, standard code you own, shaped by a single sentence.",
  },
];

/** Scene 1 types one of these, one per visit. */
export const typedPrompts = [
  "Make a calm portfolio for an independent design studio.",
  "Build a task board where my team can assign work.",
  "Create an ordering page for a small neighbourhood café.",
];

export const why = {
  eyebrow: "Context",
  title: "Stop pasting code from chat windows.",
  oldWay: {
    label: "The chat-window way",
    steps: [
      "Ask for a component",
      "Copy it, paste it, fix the imports",
      "Run it, copy the error",
      "Paste the error back, start again",
    ],
  },
  newWay: {
    label: "The StoneWeave way",
    steps: [
      "Describe the app once",
      "It keeps layout, routes, components and state together",
      "It understands your whole project before it changes a line",
      "It previews in your browser and snapshots every prompt",
    ],
  },
  linkLabel: "How it works ↑",
};

export interface ModeData {
  name: string;
  lede: string;
  points: string[];
  demoPrompt: string;
  demoResult: string;
}

export const modes = {
  eyebrow: "Control",
  title: "Three ways to work.",
  linkLabel: "Start with a sentence →",
  items: [
    {
      name: "Agent",
      lede: "Describe the app and let StoneWeave build it end to end.",
      points: ["Writes the files", "Wires routes and state", "Opens a live preview"],
      demoPrompt: "Build a collaborative project management workspace with real-time task boards and team assignment.",
      demoResult: "Generated 3 files. Ready to preview.",
    },
    {
      name: "Plan",
      lede: "Design the structure first, then decide what gets built.",
      points: ["Lists the modules", "Shows the approach", "Waits for your go"],
      demoPrompt: "Design a developer documentation hub with fuzzy search, markdown parser and interactive code blocks.",
      demoResult: "Architected 3 modules. Ready to implement.",
    },
    {
      name: "Ask",
      lede: "Point at your code and get an answer without any changes.",
      points: ["Reads your files", "Explains and suggests", "Leaves code untouched"],
      demoPrompt: "Inspect the authentication middleware and optimize session cache invalidation with Cloudflare KV.",
      demoResult: "Identified 1 optimization. Caching plan ready.",
    },
  ] satisfies ModeData[],
};

export const start = {
  title: "Start with one sentence.",
  button: "Open studio",
  note: "Export the whole project as a ZIP, any time.",
};

export const footerLinks: NavLink[] = navLinks;
