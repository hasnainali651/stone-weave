"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Editor, { type OnMount, type BeforeMount } from "@monaco-editor/react";
import { FileExplorer } from "./file-explorer";
import { useTheme } from "@/components/them-provider";
import {
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface EditorTargetRange {
  path: string;
  startLine?: number;
  endLine?: number;
  nonce: number;
}

export interface CodeEditorPanelProps {
  files: Record<string, string>;
  activeFile: string;
  targetRange?: EditorTargetRange | null;
  onActiveFileChange?: (filePath: string) => void;
  onFileContentChange: (filePath: string, content: string) => void;
}

function getLanguageFromPath(filePath: string): string {
  const extension = filePath.split(".").pop()?.toLocaleLowerCase();

  switch (extension) {
    case "tsx":
    case "ts":
      return "typescript";
    case "js":
    case "jsx":
      return "javascript";
    case "json":
    case "jsonc":
      return "json";
    case "md":
    case "markdown":
      return "markdown";
    case "css":
      return "css";
    case "scss":
      return "scss";
    case "html":
      return "html";
    case "xml":
      return "xml";
    default:
      return "plaintext";
  }
}

function getFileName(filePath: string): string {
  return filePath.split("/").pop() ?? filePath;
}

function getParentFolder(filePath: string): string {
  const idx = filePath.lastIndexOf("/");
  return idx > 0 ? filePath.slice(0, idx) : "";
}

function subscribePrefersDark(callback: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) {
    return () => {};
  }
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getPrefersDarkSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function getPrefersDarkServerSnapshot(): boolean {
  return true;
}

export function CodeEditorPanel({
  files,
  activeFile,
  targetRange,
  onActiveFileChange,
  onFileContentChange,
}: CodeEditorPanelProps) {
  const { theme } = useTheme();
  const systemPrefersDark = useSyncExternalStore(
    subscribePrefersDark,
    getPrefersDarkSnapshot,
    getPrefersDarkServerSnapshot,
  );

  const monacoTheme: "light" | "vs-dark" = useMemo(() => {
    if (theme === "light") return "light";
    if (theme === "dark") return "vs-dark";
    return systemPrefersDark ? "vs-dark" : "light";
  }, [theme, systemPrefersDark]);

  const [rawOpenTabs, setRawOpenTabs] = useState<string[]>(() =>
    activeFile && files[activeFile] !== undefined ? [activeFile] : [],
  );
  const [prevSync, setPrevSync] = useState<{
    activeFile: string;
    nonce: number | undefined;
  }>(() => ({
    activeFile,
    nonce: targetRange?.nonce,
  }));

  if (
    activeFile !== prevSync.activeFile ||
    targetRange?.nonce !== prevSync.nonce
  ) {
    setPrevSync({ activeFile, nonce: targetRange?.nonce });
    if (
      activeFile &&
      files[activeFile] !== undefined &&
      !rawOpenTabs.includes(activeFile)
    ) {
      setRawOpenTabs((prev) =>
        prev.includes(activeFile) ? prev : [...prev, activeFile],
      );
    }
  }

  const openTabs = useMemo(
    () => rawOpenTabs.filter((path) => files[path] !== undefined),
    [rawOpenTabs, files],
  );

  const [isExplorerOpen, setIsExplorerOpen] = useState(true);
  const [isMobileExplorerOpen, setIsMobileExplorerOpen] = useState(false);

  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const decorationsRef = useRef<string[]>([]);
  const highlightTimerRef = useRef<number | null>(null);
  const pendingRangeRef = useRef<EditorTargetRange | null | undefined>(targetRange);

  const currentTab = useMemo(() => {
    if (openTabs.length === 0) return "";
    if (activeFile && openTabs.includes(activeFile)) return activeFile;
    return openTabs[0];
  }, [openTabs, activeFile]);

  const handleOpenTab = useCallback(
    (filePath: string) => {
      if (files[filePath] === undefined) return;
      setRawOpenTabs((prev) => {
        const filtered = prev.filter((p) => files[p] !== undefined);
        return filtered.includes(filePath) ? filtered : [...filtered, filePath];
      });
      setPrevSync((prev) => ({ ...prev, activeFile: filePath }));
      onActiveFileChange?.(filePath);
    },
    [files, onActiveFileChange],
  );

  const handleCloseTab = useCallback(
    (filePath: string, event?: React.MouseEvent) => {
      event?.stopPropagation();
      setRawOpenTabs((prev) => {
        const valid = prev.filter((p) => files[p] !== undefined);
        const index = valid.indexOf(filePath);
        if (index === -1) return valid;
        const next = valid.filter((p) => p !== filePath);

        if (currentTab === filePath && next.length > 0) {
          const fallback = next[Math.min(index, next.length - 1)];
          queueMicrotask(() => {
            onActiveFileChange?.(fallback);
          });
        }
        return next;
      });
    },
    [currentTab, files, onActiveFileChange],
  );

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tab of openTabs) {
      const name = getFileName(tab);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
  }, [openTabs]);

  const unopenedFiles = useMemo(
    () =>
      Object.keys(files)
        .filter((path) => !openTabs.includes(path))
        .sort((a, b) => a.localeCompare(b)),
    [files, openTabs],
  );

  const applyRangeToEditor = useCallback(
    (editor: Parameters<OnMount>[0], range: EditorTargetRange | null | undefined) => {
      if (!range || range.path !== currentTab || !range.startLine) {
        return;
      }
      const model = editor.getModel();
      if (!model) return;
      const lineCount = Math.max(1, model.getLineCount());
      const startLineNumber = Math.min(
        Math.max(1, Math.floor(range.startLine)),
        lineCount,
      );
      const rawEnd = range.endLine ?? startLineNumber;
      const endLineNumber = Math.min(
        Math.max(startLineNumber, Math.floor(rawEnd)),
        lineCount,
      );
      const endColumn = model.getLineMaxColumn(endLineNumber);

      editor.revealRangeInCenter({
        startLineNumber,
        startColumn: 1,
        endLineNumber,
        endColumn,
      });
      editor.setPosition({ lineNumber: startLineNumber, column: 1 });

      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
        {
          range: {
            startLineNumber,
            startColumn: 1,
            endLineNumber,
            endColumn,
          },
          options: {
            isWholeLine: true,
            className: "editor-deep-link-highlight",
          },
        },
      ]);
      highlightTimerRef.current = window.setTimeout(() => {
        if (editorRef.current) {
          decorationsRef.current = editorRef.current.deltaDecorations(
            decorationsRef.current,
            [],
          );
        }
        highlightTimerRef.current = null;
      }, 1800);
    },
    [currentTab],
  );

  const handleEditorWillMount: BeforeMount = useCallback((monaco) => {
    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.Latest,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
      allowJs: true,
      allowNonTsExistentLib: true,
      esModuleInterop: true,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    });

    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: true,
    });
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: true,
    });
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.Latest,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
      allowJs: true,
      allowNonTsExistentLib: true,
      esModuleInterop: true,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    });
  }, []);

  const handleEditorDidMount: OnMount = useCallback(
    (editor) => {
      editorRef.current = editor;
      if (pendingRangeRef.current) {
        window.requestAnimationFrame(() => {
          applyRangeToEditor(editor, pendingRangeRef.current);
        });
      }
    },
    [applyRangeToEditor],
  );

  useEffect(() => {
    pendingRangeRef.current = targetRange;
    if (!targetRange || !editorRef.current) return;
    const editor = editorRef.current;
    const rafId = window.requestAnimationFrame(() => {
      applyRangeToEditor(editor, targetRange);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [targetRange, currentTab, applyRangeToEditor]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleEditorChange = useCallback(
    (value: string | undefined) => {
      if (value !== undefined && currentTab) {
        onFileContentChange(currentTab, value);
      }
    },
    [currentTab, onFileContentChange],
  );

  const activeContent = currentTab ? (files[currentTab] ?? "") : "";
  const language = getLanguageFromPath(currentTab);

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-background">
      {isExplorerOpen ? (
        <div className="hidden w-56 shrink-0 md:block">
          <FileExplorer
            files={files}
            activeFile={currentTab}
            onFileSelect={handleOpenTab}
          />
        </div>
      ) : null}

      {isMobileExplorerOpen ? (
        <div className="absolute inset-y-0 left-0 z-20 w-64 shadow-lg md:hidden">
          <FileExplorer
            files={files}
            activeFile={currentTab}
            onFileSelect={handleOpenTab}
            onCloseMobile={() => setIsMobileExplorerOpen(false)}
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-10 shrink-0 items-center border-b border-border bg-muted/20">
          <button
            type="button"
            onClick={() => setIsExplorerOpen((prev) => !prev)}
            aria-label={
              isExplorerOpen ? "Hide file explorer" : "Show file explorer"
            }
            title={
              isExplorerOpen ? "Hide file explorer" : "Show file explorer"
            }
            className="hidden h-full shrink-0 cursor-pointer items-center justify-center border-r border-border px-2.5 text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground md:inline-flex"
          >
            {isExplorerOpen ? (
              <PanelLeftClose className="size-3.5" />
            ) : (
              <PanelLeftOpen className="size-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsMobileExplorerOpen((prev) => !prev)}
            aria-label="Toggle file explorer"
            title="Files"
            className="inline-flex h-full shrink-0 cursor-pointer items-center justify-center border-r border-border px-2.5 text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground md:hidden"
          >
            <PanelLeftOpen className="size-3.5" />
          </button>

          <div
            role="tablist"
            aria-label="Open files"
            className="flex min-w-0 flex-1 items-center overflow-x-auto scrollbar-none"
          >
            {openTabs.map((tabPath) => {
              const name = getFileName(tabPath);
              const isTabActive = tabPath === currentTab;
              const isDuplicate = (duplicateNames.get(name) ?? 0) > 1;
              const parentDir = isDuplicate ? getParentFolder(tabPath) : "";

              return (
                <div
                  key={tabPath}
                  role="tab"
                  aria-selected={isTabActive}
                  title={tabPath}
                  className={cn(
                    "group relative flex h-10 shrink-0 items-center gap-1 border-r border-border pr-1.5 text-xs transition-colors",
                    isTabActive
                      ? "bg-background font-medium text-foreground"
                      : "bg-transparent text-muted-foreground hover:bg-accent/40 hover:text-foreground",
                  )}
                >
                  {isTabActive ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-primary"
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleOpenTab(tabPath)}
                    className="flex h-full cursor-pointer items-center gap-1.5 pl-3 pr-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50"
                  >
                    <FileText className="size-3 shrink-0 text-muted-foreground" />
                    <span className="max-w-36 truncate">{name}</span>
                    {parentDir ? (
                      <span className="max-w-24 truncate text-[10px] text-muted-foreground/70">
                        {parentDir}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleCloseTab(tabPath, e)}
                    aria-label={`Close ${name}`}
                    title={`Close ${name}`}
                    className={cn(
                      "inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                      !isTabActive &&
                        "opacity-70 group-hover:opacity-100 focus-visible:opacity-100",
                    )}
                  >
                    <X className="size-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {unopenedFiles.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Open file tab"
                  title="Open file tab"
                  className="inline-flex h-full shrink-0 cursor-pointer items-center justify-center border-l border-border px-2.5 text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
                >
                  <Plus className="size-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-72 w-60 overflow-y-auto">
                {unopenedFiles.map((filePath) => (
                  <DropdownMenuItem
                    key={filePath}
                    onClick={() => handleOpenTab(filePath)}
                    className="cursor-pointer gap-2 text-xs"
                  >
                    <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{filePath}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>

        <div className="flex-1 min-h-0">
          {currentTab ? (
            <Editor
              height="100%"
              language={language}
              path={currentTab}
              keepCurrentModel={true}
              value={activeContent}
              theme={monacoTheme}
              onChange={handleEditorChange}
              beforeMount={handleEditorWillMount}
              onMount={handleEditorDidMount}
              options={{
                minimap: { enabled: true },
                wordWrap: "on",
                formatOnPaste: true,
                tabSize: 2,
                fontSize: 13,
                lineHeight: 20,
                padding: { top: 12 },
                scrollBeyondLastLine: false,
                automaticLayout: true,
                scrollbar: {
                  verticalScrollbarSize: 8,
                  horizontalScrollbarSize: 8,
                },
              }}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
              <FileText className="size-8 text-muted-foreground/50" />
              <p className="font-medium text-foreground">No file open</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Select a file from the explorer or use the + button to open a tab.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
