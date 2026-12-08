import React, { useCallback, useEffect, useRef } from "react";
import Editor, { type OnMount, type BeforeMount } from "@monaco-editor/react";
import { FileExplorer } from "./file-explorer";
import { FileText } from "@/components/icons";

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
      return "typescript";
    case "ts":
      return "typescript";
    case "js":
      return "javascript";
    case "jsx":
      return "javascript";
    case "json":
      return "json";
    case "md":
      return "markdown";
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
    case "json":
    case "jsonc":
      return "json";
    default:
      return "plaintext";
  }
}

function getFileName(filePath: string): string {
  return filePath.split("/").pop() ?? filePath;
}

export function CodeEditorPanel({
  files,
  activeFile,
  targetRange,
  onActiveFileChange,
  onFileContentChange,
}: CodeEditorPanelProps) {
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const decorationsRef = useRef<string[]>([]);
  const highlightTimerRef = useRef<number | null>(null);
  const pendingRangeRef = useRef<EditorTargetRange | null | undefined>(targetRange);

  const applyRangeToEditor = useCallback(
    (editor: Parameters<OnMount>[0], range: EditorTargetRange | null | undefined) => {
      if (!range || range.path !== activeFile || !range.startLine) {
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
    [activeFile],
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

    // Disable semantic and syntax validation to avoid red squiggly lines
    // on generated code that lacks full definitions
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
  }, [targetRange, activeFile, applyRangeToEditor]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleEditorChange = useCallback(
    (value: string | undefined) => {
      if (value !== undefined) {
        onFileContentChange(activeFile, value);
      }
    },
    [activeFile, onFileContentChange],
  );

  const activeContent = files[activeFile] ?? "";
  const language = getLanguageFromPath(activeFile);

  return (
    <div className="flex h-full w-full overflow-hidden">
      <div className="hidden w-52 shrink-0 md:block">
        <FileExplorer
          files={files}
          activeFile={activeFile}
          onFileSelect={onActiveFileChange ?? (() => {})}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-10 items-center gap-2 border-b border-border px-3 overflow-hidden">
          <div className="flex min-w-0 items-center gap-1.5 rounded-md bg-accent/50 px-2.5 py-1">
            <FileText className="size-3 shrink-0 text-muted-foreground" />
            <span className="truncate text-xs font-medium">
              {getFileName(activeFile)}
            </span>
          </div>
        </div>

        <div className="flex-1 min-h-0">
          <Editor
            height="100%"
            language={language}
            path={activeFile || undefined}
            keepCurrentModel={true}
            value={activeContent}
            theme="vs-dark"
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
        </div>
      </div>
    </div>
  );
}
