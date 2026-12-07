/**
 * lib/codesandbox.ts
 *
 * Generates standalone public live preview URLs on https://<id>.csb.app
 * using CodeSandbox's Define API.
 *
 * Key design decisions:
 * - Strip @tailwind directives from CSS files — CSB has no PostCSS pipeline,
 *   so those directives make the bundler fail silently (blank white page).
 *   Tailwind styles are provided via CDN in public/index.html instead.
 * - Auto-detect the real App entry file rather than blindly importing "./App".
 * - Always include an explicit React import in the generated entry point.
 */

export interface CodeSandboxResult {
  sandboxId: string;
  previewUrl: string;
  editorUrl: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSensitiveOrUnsafePath(cleanPath: string): boolean {
  if (!cleanPath || cleanPath.includes("\\") || cleanPath.includes("\0")) return true;
  if (cleanPath.split("/").some((seg) => seg === ".." || seg === ".")) return true;
  const basename = cleanPath.split("/").pop() ?? cleanPath;
  if (/^\.env(\.|$)/i.test(basename)) return true;
  if (/^\.dev\.vars(\.|$)/i.test(basename)) return true;
  if (/^wrangler\.(toml|json|jsonc)$/i.test(basename)) return true;
  if (/^\.(npmrc|pypirc|netrc)$/i.test(basename)) return true;
  if (/^id_(rsa|ed25519|ecdsa)(\.|$)/i.test(basename)) return true;
  if (/^(credentials|secrets?)(\.[^.]+)?\.json$/i.test(basename)) return true;
  if (/\.(pem|key|p8|p12|pfx|crt)$/i.test(basename)) return true;
  return false;
}

/**
 * Strips Tailwind/PostCSS directives that break CodeSandbox's bundler.
 * Lines beginning with @tailwind, @layer, @apply are removed.
 */
function stripTailwindDirectives(css: string): string {
  return css
    .split("\n")
    .filter((line) => {
      const trimmed = line.trimStart();
      return (
        !trimmed.startsWith("@tailwind") &&
        !trimmed.startsWith("@layer") &&
        !trimmed.startsWith("@apply")
      );
    })
    .join("\n");
}

/**
 * Finds the most likely "App" component file from the project files.
 * Returns the import path relative to src/index.tsx.
 */
function detectAppEntry(files: Record<string, string>): string {
  const candidates: Array<[string, string]> = [
    ["src/App.tsx", "./App"],
    ["src/App.jsx", "./App"],
    ["src/app.tsx", "./app"],
    ["src/app.jsx", "./app"],
    ["App.tsx", "../App"],
    ["App.jsx", "../App"],
    ["src/page.tsx", "./page"],
    ["src/Page.tsx", "./Page"],
  ];
  for (const [filePath, importPath] of candidates) {
    if (files[filePath] !== undefined) {
      return importPath;
    }
  }
  return "./App"; // fallback
}

/**
 * Creates a standalone CodeSandbox sandbox from project files and returns
 * the public *.csb.app live preview URL.
 *
 * @param files - Record of file paths to content (e.g. { "src/App.tsx": "..." })
 * @param projectName - Optional name of the project
 * @returns Object with sandboxId, previewUrl (https://<id>.csb.app), and editorUrl
 */
export async function createCodeSandboxPreview(
  files: Record<string, string>,
  projectName?: string
): Promise<CodeSandboxResult> {
  const csbFiles: Record<string, { content: string }> = {};

  // ── 1. Extract dependencies from project's package.json ──────────────────
  let dependencies: Record<string, string> = {
    react: "^18.2.0",
    "react-dom": "^18.2.0",
    "@hugeicons/react": "^1.1.10",
    "@hugeicons/core-free-icons": "^4.4.0",
    clsx: "^2.1.1",
    "tailwind-merge": "^2.5.2",
  };

  if (files["package.json"]) {
    try {
      const parsed = JSON.parse(files["package.json"]);
      if (parsed.dependencies && typeof parsed.dependencies === "object") {
        dependencies = { ...dependencies, ...parsed.dependencies };
      }
    } catch {
      // Use defaults if package.json is invalid
    }
  }

  // Remove packages that are build-tool-only — CSB doesn't need them
  // and they can cause resolution failures in its browser bundler
  const buildToolPackages = [
    "tailwindcss",
    "postcss",
    "autoprefixer",
    "vite",
    "@vitejs/plugin-react",
    "@vitejs/plugin-react-swc",
    "typescript",
    "eslint",
    "prettier",
  ];
  for (const pkg of buildToolPackages) {
    delete dependencies[pkg];
  }

  const safeName = (projectName || "stoneweave-preview")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-");

  // ── 2. package.json ───────────────────────────────────────────────────────
  csbFiles["package.json"] = {
    content: JSON.stringify(
      {
        name: safeName,
        main: "src/index.tsx",
        dependencies,
      },
      null,
      2
    ),
  };

  // ── 3. public/index.html with Tailwind CDN ────────────────────────────────
  // Tailwind is served via CDN so @tailwind directives in CSS are not needed.
  if (!files["public/index.html"] && !files["index.html"]) {
    csbFiles["public/index.html"] = {
      content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(projectName || "StoneWeave Preview")}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
    </style>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`,
    };
  }

  // ── 4. Populate all project files ────────────────────────────────────────
  // Strip @tailwind/@layer/@apply from CSS — CSB has no PostCSS, these crash the bundler.
  for (const [filePath, content] of Object.entries(files)) {
    if (filePath === "package.json") continue; // handled above

    const cleanPath = filePath.startsWith("/") ? filePath.slice(1) : filePath;
    if (isSensitiveOrUnsafePath(cleanPath)) continue;
    let fileContent = content ?? "";

    if (cleanPath.endsWith(".css")) {
      fileContent = stripTailwindDirectives(fileContent);
    }

    csbFiles[cleanPath] = { content: fileContent };
  }

  // ── 5. Ensure src/index.tsx entry point exists ────────────────────────────
  if (!files["src/index.tsx"] && !files["index.tsx"]) {
    const appImportPath = detectAppEntry(files);

    // Only import index.css if it has content beyond Tailwind directives
    const rawCss = files["src/index.css"] ?? "";
    const strippedCss = stripTailwindDirectives(rawCss).trim();
    const shouldImportCss = strippedCss.length > 0;

    const entryLines = [
      `import React from "react";`,
      `import { createRoot } from "react-dom/client";`,
      `import App from "${appImportPath}";`,
      ...(shouldImportCss ? [`import "./index.css";`] : []),
      ``,
      `const container = document.getElementById("root");`,
      `if (container) {`,
      `  createRoot(container).render(<App />);`,
      `}`,
    ];

    csbFiles["src/index.tsx"] = {
      content: entryLines.join("\n"),
    };
  }

  // ── 6. Call CodeSandbox Define API ────────────────────────────────────────
  const response = await fetch(
    "https://codesandbox.io/api/v1/sandboxes/define?json=1",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ files: csbFiles }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `CodeSandbox API error (${response.status}): ${errorText || response.statusText}`
    );
  }

  const data = (await response.json()) as { sandbox_id?: string };
  if (!data.sandbox_id) {
    throw new Error("CodeSandbox API did not return a sandbox ID");
  }

  const sandboxId = data.sandbox_id;
  return {
    sandboxId,
    previewUrl: `https://${sandboxId}.csb.app`,
    editorUrl: `https://codesandbox.io/s/${sandboxId}`,
  };
}

