const MAX_FILE_PATH_LENGTH = 256;

/**
 * Validates a project-relative file path from model output or URL query parameters.
 * Rejects absolute paths, directory traversal (`..`), backslashes, URL schemes,
 * control characters, and `manifest.json`.
 */
export function isValidProjectFilePath(filePath: unknown): filePath is string {
  if (typeof filePath !== "string") return false;
  const trimmed = filePath.trim();
  if (!trimmed || trimmed.length > MAX_FILE_PATH_LENGTH) return false;
  if (trimmed.includes("\0")) return false;
  if (trimmed.startsWith("/")) return false;
  if (trimmed.includes("\\")) return false;
  if (trimmed.includes(":")) return false;
  if (trimmed === "manifest.json") return false;

  const segments = trimmed.split("/");
  for (const segment of segments) {
    if (!segment || segment === "." || segment === "..") {
      return false;
    }
  }

  return true;
}

/**
 * Normalizes an optional leading `./` and validates that the path resolves
 * cleanly inside the project workspace.
 */
export function resolveSafeProjectPath(
  rawPath: unknown,
  projectFiles?: Record<string, string>,
): {
  valid: boolean;
  normalizedPath?: string;
  existsInProject?: boolean;
} {
  if (typeof rawPath !== "string") {
    return { valid: false };
  }
  let candidate = rawPath.trim();
  if (candidate.startsWith("./")) {
    candidate = candidate.slice(2);
  }
  if (!isValidProjectFilePath(candidate)) {
    return { valid: false };
  }
  const existsInProject = projectFiles
    ? Object.prototype.hasOwnProperty.call(projectFiles, candidate)
    : undefined;

  return {
    valid: true,
    normalizedPath: candidate,
    existsInProject,
  };
}
