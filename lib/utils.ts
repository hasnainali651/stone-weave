import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const ALLOWED_REDIRECT_HOSTS = [
  "localhost",
  "localhost:3000",
];

const BLOCKED_REDIRECT_PATH_PREFIXES = [
  "/sign-in",
  "/sign-up",
  "/signin",
  "/signup",
  "/sso-callback",
];

export function isAuthRedirectLoop(path: string): boolean {
  const normalized = path.toLowerCase().split("?")[0].split("#")[0];
  return BLOCKED_REDIRECT_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(prefix + "/")
  );
}

export function tryDecodeOnce(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function tryDoubleDecode(raw: string): string {
  let result = raw;
  for (let i = 0; i < 2; i++) {
    try {
      const next = decodeURIComponent(result);
      if (next === result) break;
      result = next;
    } catch {
      break;
    }
  }
  return result;
}

export function tryDecodeMax(raw: string, passes = 4): string {
  let result = raw;
  for (let i = 0; i < passes; i++) {
    const next = tryDecodeOnce(result);
    if (next === result) break;
    result = next;
  }
  return result;
}

function unwrapNestedRedirect(
  rawCandidate: string,
  serverOrigin?: string,
  depth = 0,
): string | null {
  if (depth > 3) return null;
  if (!rawCandidate || typeof rawCandidate !== "string") return null;

  const candidate = tryDecodeMax(rawCandidate);

  if (/[\s<>"'\\]/.test(candidate)) {
    console.warn("[sanitizeRedirect] Rejected redirect with suspicious chars");
    return null;
  }

  let urlToParse = candidate;
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    const origin =
      serverOrigin ??
      (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
    urlToParse = origin.replace(/\/$/, "") + candidate;
  }

  try {
    const baseOrigin =
      serverOrigin ??
      (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
    const parsed = new URL(urlToParse, baseOrigin);

    const hostOk = ALLOWED_REDIRECT_HOSTS.some((host) => parsed.host === host);
    const protocolOk = parsed.protocol === "http:" || parsed.protocol === "https:";
    const sameOrigin = parsed.origin === baseOrigin;
    if (!(hostOk && protocolOk) && !sameOrigin) {
      console.warn("[sanitizeRedirect] Rejected disallowed host/protocol:", {
        host: parsed.host,
        protocol: parsed.protocol,
      });
      return null;
    }

    const nestedRedirect = parsed.searchParams.get("redirect_url");
    const nestedReturnBack = parsed.searchParams.get("returnBackUrl");
    const nestedAfterSignIn = parsed.searchParams.get("after_sign_in_url");
    const nestedSource = nestedRedirect ?? nestedReturnBack ?? nestedAfterSignIn;

    const isAuthSelf = isAuthRedirectLoop(parsed.pathname);
    if (isAuthSelf && nestedSource) {
      console.log(
        `[sanitizeRedirect] Unwrapping auth-page self-reference (depth=${depth}) -> recursing`,
      );
      const inner = unwrapNestedRedirect(nestedSource, serverOrigin, depth + 1);
      if (inner) return inner;
    }

    const safePath = parsed.pathname + parsed.search + parsed.hash;
    if (isAuthRedirectLoop(safePath)) {
      console.warn(
        "[sanitizeRedirect] Rejected final redirect pointing to auth page (loop):",
        safePath,
      );
      return null;
    }
    return safePath;
  } catch (err) {
    console.warn("[sanitizeRedirect] URL parse failed for:", candidate, err);
    return null;
  }
}

export function sanitizeAndValidateRedirectUrl(raw: string | null | undefined, serverOrigin?: string): string | undefined {
  if (!raw) return undefined;

  const unwrapped = unwrapNestedRedirect(raw, serverOrigin);
  if (!unwrapped) {
    console.warn("[sanitizeRedirect] All unwrap attempts failed; falling back to undefined.");
    return undefined;
  }

  const decoded = unwrapped;

  if (!decoded || typeof decoded !== "string") {
    return undefined;
  }

  if (decoded.startsWith("/") && !decoded.startsWith("//")) {
    if (/[\s<>\"'\\]/.test(decoded)) {
      console.warn("[sanitizeRedirect] Rejected redirect_url with suspicious characters:", decoded);
      return undefined;
    }
    if (isAuthRedirectLoop(decoded)) {
      console.warn("[sanitizeRedirect] Rejected redirect_url pointing to auth page (loop prevention):", decoded);
      return undefined;
    }
    console.log(`[sanitizeRedirect] Using relative redirect: ${decoded}`);
    return decoded;
  }

  try {
    const baseOrigin = serverOrigin ?? (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
    const parsed = new URL(decoded, baseOrigin);
    const hostOk = ALLOWED_REDIRECT_HOSTS.some(host => parsed.host === host);
    const protocolOk = parsed.protocol === "http:" || parsed.protocol === "https:";

    if (hostOk && protocolOk) {
      const safePath = parsed.pathname + parsed.search + parsed.hash;
      if (isAuthRedirectLoop(safePath)) {
        console.warn("[sanitizeRedirect] Rejected normalized redirect_url pointing to auth page (loop prevention):", safePath);
        return undefined;
      }
      console.log(`[sanitizeRedirect] Using normalized redirect from absolute URL: ${safePath}`);
      return safePath;
    }

    console.warn("[sanitizeRedirect] Rejected redirect_url for disallowed host/protocol:", {
      host: parsed.host,
      protocol: parsed.protocol,
      original: decoded,
    });
    return undefined;
  } catch (err) {
      console.warn("[sanitizeRedirect] Failed to parse redirect_url as URL, using default:", decoded, err);
      return undefined;
    }
}
