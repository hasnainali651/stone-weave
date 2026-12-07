"use client";

import {
  SandpackLayout,
  SandpackPreview,
  SandpackProvider,
  useSandpack,
} from "@codesandbox/sandpack-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

export interface PreviewPanelProps {
  files: Record<string, string>;
  onError: (error: { message: string }) => void;
}

function extractDependencies(
  files: Record<string, string>,
): Record<string, string> {
  const baseDep: Record<string, string> = {
    react: "^18.2.0",
    "react-dom": "^18.2.0",
  };

  const packageJsonContent = files["package.json"];
  if (!packageJsonContent) return baseDep;

  try {
    const packageJson = JSON.parse(packageJsonContent);
    return { ...baseDep, ...(packageJson.dependencies || {}) };
  } catch (error) {
    return baseDep;
  }
}

function toSandpackFile(
  files: Record<string, string>,
): Record<string, { code: string }> {
  const sandpackFiles: Record<string, { code: string }> = {};

  for (const [path, content] of Object.entries(files)) {
    const sandpackPath = path.startsWith("src/")
      ? `/${path.slice(4)}`
      : `/${path}`;
    sandpackFiles[sandpackPath] = { code: content };
  }

  return sandpackFiles;
}

function ErrorListener({
  onError,
}: {
  onError: (error: { message: string }) => void;
}) {
  const { sandpack, listen } = useSandpack();
  const debouncedRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastErrorRef = useRef<string>("");

  const handleError = useCallback(
    (error: any) => {
      // Log full error payload for debugging purposes
      console.log("[Preview Error] Full error payload:", error);

      // Convert any error to a safe string message
      let message: string;
      if (typeof error === "string") {
        message = error;
      } else if (error instanceof Error) {
        message = `${error.message}\n${error.stack || ""}`;
      } else if (error && typeof error === "object" && "message" in error) {
        message = String(error.message);
      } else {
        try {
          message = JSON.stringify(error, null, 2);
        } catch {
          message = "An error occurred";
        }
      }

      // Dedup: skip if same error message as last reported
      if (message === lastErrorRef.current) return;

      // Clear existing debounce timer
      if (debouncedRef.current) clearTimeout(debouncedRef.current);

      // Wait 1.5s for Sandpack to settle before reporting
      debouncedRef.current = setTimeout(() => {
        lastErrorRef.current = message;
        onError({ message });
      }, 1500);
    },
    [onError],
  );

  useEffect(() => {
    if (sandpack.error?.message) {
      handleError(sandpack.error.message);
    }
  }, [handleError, sandpack.error]);

  useEffect(() => {
    const unsubscribe = listen((msg) => {
      // Cast to unknown first to safety access additional properties
      const raw = msg as unknown as Record<string, unknown>;

      // Detect "show-error" action message (build errors)
      if (msg.type === "action" && raw.action === "show-error") {
        const errorMessage =
          (raw.message as string) || (raw.title as string) || "Build error";
        handleError(errorMessage);
      }

      // Detect console error messages (runtime errors)
      if (msg.type === "console" && raw.log) {
        const logs = raw.log as Array<{ method?: string; data?: string[] }>;

        for (const log of Array.isArray(logs) ? logs : [logs]) {
          if (log.method === "error" && log.data && log.data.length > 0) {
            handleError(log.data.join(" "));
            break;
          }
        }
      }
    });

    return () => {
      unsubscribe();
      if (debouncedRef.current) clearTimeout(debouncedRef.current);
    };
  }, [listen, handleError]);

  return null;
}

function StoneWavesBedge() {
  const [hovered, setHovered] = useState(false);

  return (
    <a
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        borderRadius: 6,
        padding: "4px 8px",
        fontSize: "12",
        cursor: "pointer",
        textDecoration: "none",
        transition: "all 150ms ease",
        color: hovered ? "#ffffff" : "#808080",
        backgroundColor: hovered ? "rgba(255, 255, 255, 0.08)" : "transparent",
        border: `1px solid ${hovered ? "rgba(255, 255, 255, 0.15)" : "transparent"}`,
      }}
    >
      <Image
        width={22}
        height={22}
        loading="eager"
        className="rounded-sm"
        src="/logo.svg"
        alt="StoneWaves"
      />
      Build with StoneWaves
    </a>
  );
}

export function PreviewPanel({ files, onError }: PreviewPanelProps) {
  const sandpackFiles = toSandpackFile(files);
  const dependencies = extractDependencies(files);

  return (
    <div className="sandpack-stretch h-full w-full">
      <SandpackProvider
        template="react-ts"
        theme="dark"
        files={sandpackFiles}
        options={{ externalResources: ["https://cdn.tailwindcss.com"] }}
        customSetup={{ dependencies }}
      >
        {onError && <ErrorListener onError={onError} />}
        <SandpackLayout
          style={{ height: "100%", border: "none", borderRadius: 0 }}
        >
          <SandpackPreview
            showNavigator
            showRefreshButton
            showOpenInCodeSandbox={false}
            actionsChildren={
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <StoneWavesBedge />
              </div>
            }
            style={{ height: "100%" }}
          />
        </SandpackLayout>
      </SandpackProvider>
    </div>
  );
}
