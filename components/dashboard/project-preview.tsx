"use client";

import {
  useSandpack,
  SandpackProvider,
  SandpackPreview,
  SandpackLayout,
} from "@codesandbox/sandpack-react";
import { useCallback, useEffect, useMemo, useRef } from "react";

export interface ProjectPreviewProps {
  files: Record<string, string>;
  onLoad?: () => void;
}

const VIRTUAL_WIDTH = 1024;
const VIRTUAL_HEIGHT = 640;

function toSandpackFile(
  files: Record<string, string>,
): Record<string, { code: string }> {
  const sandpackFiles: Record<string, { code: string }> = {};

  for (const [path, content] of Object.entries(files)) {
    const cleanPath = path.replace(/^\/+/, "");
    const sandpackPath = cleanPath.startsWith("src/")
      ? `/${cleanPath.slice(4)}`
      : `/${cleanPath}`;
    sandpackFiles[sandpackPath] = { code: content };
  }

  return sandpackFiles;
}

function extractDependencies(
  files: Record<string, string>,
): Record<string, string> {
  const baseDeps: Record<string, string> = {
    react: "^18.2.0",
    "react-dom": "^18.2.0",
  };

  const packageJsonContent = files["package.json"] ?? files["/package.json"];
  if (!packageJsonContent) {
    return baseDeps;
  }

  try {
    const parsed = JSON.parse(packageJsonContent) as {
      dependencies?: Record<string, string>;
    };
    return { ...baseDeps, ...(parsed.dependencies || {}) };
  } catch {
    return baseDeps;
  }
}

function LoadNotifier({ onLoad }: { onLoad?: () => void }) {
  const { sandpack, listen } = useSandpack();
  const onLoadRef = useRef(onLoad);
  const notifiedRef = useRef(false);

  useEffect(() => {
    onLoadRef.current = onLoad;
  }, [onLoad]);

  const notifyLoaded = useCallback(() => {
    if (notifiedRef.current) return;
    notifiedRef.current = true;
    onLoadRef.current?.();
  }, []);

  useEffect(() => {
    if (sandpack.error || sandpack.status === "timeout") {
      notifyLoaded();
    }
  }, [notifyLoaded, sandpack.error, sandpack.status]);

  useEffect(() => {
    const unsubscribe = listen((message) => {
      const raw = message as unknown as { action?: string };
      if (
        message.type === "done" ||
        (message.type === "action" && raw.action === "show-error")
      ) {
        notifyLoaded();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [listen, notifyLoaded]);

  return null;
}

export function ProjectPreview({ files, onLoad }: ProjectPreviewProps) {
  const sandpackFiles = useMemo(() => toSandpackFile(files), [files]);
  const dependencies = useMemo(() => extractDependencies(files), [files]);
  const customSetup = useMemo(() => ({ dependencies }), [dependencies]);

  return (
    <div
      className="origin-top-left"
      style={{ width: VIRTUAL_WIDTH, height: VIRTUAL_HEIGHT }}
    >
      <div className="sandpack-stretch h-full w-full">
        <SandpackProvider
          template="react-ts"
          theme="dark"
          files={sandpackFiles}
          options={{ externalResources: ["https://cdn.tailwindcss.com"] }}
          customSetup={customSetup}
        >
          <LoadNotifier onLoad={onLoad} />
          <SandpackLayout
            style={{ height: "100%", border: "none", borderRadius: 0 }}
          >
            <SandpackPreview
              showNavigator={false}
              showOpenInCodeSandbox={false}
              showRefreshButton={false}
              style={{ height: "100%" }}
            />
          </SandpackLayout>
        </SandpackProvider>
      </div>
    </div>
  );
}
