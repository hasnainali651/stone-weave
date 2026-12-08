"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FileTree,
  FileTreeFile,
  FileTreeFolder,
  FileTreeIcon,
  FileTreeName,
} from "@/components/ai-elements/file-tree";
import { FileText, X } from "@/components/icons";
import { cn } from "@/lib/utils";

interface TreeNode {
  name: string;
  path: string;
  children?: TreeNode[];
}

export interface FileExplorerProps {
  files: Record<string, string>;
  activeFile: string;
  onFileSelect: (filePath: string) => void;
  className?: string;
  onCloseMobile?: () => void;
}

function buildFileTree(filePaths: string[]): {
  nodes: TreeNode[];
  folderPaths: string[];
} {
  const root: TreeNode[] = [];
  const folderSet = new Set<string>();

  for (const filePath of filePaths) {
    const parts = filePath.split("/").filter(Boolean);
    let currentLevel = root;
    let runningPath = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      runningPath = runningPath ? `${runningPath}/${part}` : part;
      const isFile = i === parts.length - 1;

      let existingNode = currentLevel.find((node) => node.name === part);

      if (!existingNode) {
        existingNode = isFile
          ? { name: part, path: filePath }
          : { name: part, path: runningPath, children: [] };
        currentLevel.push(existingNode);
      }

      if (!isFile && existingNode.children) {
        folderSet.add(runningPath);
        currentLevel = existingNode.children;
      }
    }
  }

  function sortRecursively(nodes: TreeNode[]): TreeNode[] {
    nodes.sort((a, b) => {
      const aIsFolder = Boolean(a.children);
      const bIsFolder = Boolean(b.children);
      if (aIsFolder && !bIsFolder) return -1;
      if (!aIsFolder && bIsFolder) return 1;
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) {
      if (node.children) {
        sortRecursively(node.children);
      }
    }
    return nodes;
  }

  return {
    nodes: sortRecursively(root),
    folderPaths: Array.from(folderSet),
  };
}

function renderTreeNodes(nodes: TreeNode[]): React.ReactNode {
  return nodes.map((node) => {
    if (node.children) {
      return (
        <FileTreeFolder key={node.path} path={node.path} name={node.name}>
          {renderTreeNodes(node.children)}
        </FileTreeFolder>
      );
    }

    return (
      <FileTreeFile
        key={node.path}
        path={node.path}
        name={node.name}
        icon={<FileText className="size-3.5 shrink-0 text-muted-foreground" />}
      />
    );
  });
}

export function FileExplorer({
  files,
  activeFile,
  onFileSelect,
  className,
  onCloseMobile,
}: FileExplorerProps) {
  const filePaths = useMemo(() => Object.keys(files), [files]);
  const { nodes, folderPaths } = useMemo(
    () => buildFileTree(filePaths),
    [filePaths],
  );

  const seenFoldersRef = useRef<Set<string>>(new Set(folderPaths));
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(
    () => new Set(folderPaths),
  );

  useEffect(() => {
    const newFolders = folderPaths.filter((p) => !seenFoldersRef.current.has(p));
    if (newFolders.length === 0) return;
    newFolders.forEach((p) => seenFoldersRef.current.add(p));
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      newFolders.forEach((p) => next.add(p));
      return next;
    });
  }, [folderPaths]);

  const handleSelect = useCallback(
    (path: string) => {
      if (files[path] !== undefined) {
        onFileSelect(path);
        onCloseMobile?.();
        return;
      }

      setExpandedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(path)) {
          next.delete(path);
        } else {
          next.add(path);
        }
        return next;
      });
    },
    [files, onFileSelect, onCloseMobile],
  );

  return (
    <div
      className={cn(
        "flex h-full flex-col border-r border-border bg-background",
        className,
      )}
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-3">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Files
        </span>
        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close file explorer"
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto">
        {nodes.length > 0 ? (
          <FileTree
            expanded={expandedPaths}
            onExpandedChange={setExpandedPaths}
            selectedPath={activeFile}
            onSelect={handleSelect}
            className="rounded-none border-none bg-transparent font-sans text-xs"
          >
            {renderTreeNodes(nodes)}
          </FileTree>
        ) : (
          <div className="p-3 text-xs text-muted-foreground">
            No files in project
          </div>
        )}
      </div>
    </div>
  );
}

export { FileTreeIcon, FileTreeName };
