import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/project(.*)",
  "/preview(.*)",
  "/analytics(.*)",
  "/settings(.*)",
  "/help(.*)",
])

const isAuthRoute = createRouteMatcher([
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/signin(.*)',
  '/signup(.*)',
])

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

function isAuthPathLoop(pathname: string): boolean {
  const normalized = pathname.toLowerCase().split("?")[0].split("#")[0];
  return BLOCKED_REDIRECT_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(prefix + "/")
  );
}

function tryDecodeOnce(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function tryDecodeMax(raw: string, passes = 4): string {
  let result = raw;
  for (let i = 0; i < passes; i++) {
    const next = tryDecodeOnce(result);
    if (next === result) break;
    result = next;
  }
  return result;
}

function unwrapNestedRedirect(rawCandidate: string, baseUrl: string, depth = 0): string | null {
  if (depth > 3) return null;
  if (!rawCandidate || typeof rawCandidate !== "string") return null;

  const candidate = tryDecodeMax(rawCandidate);

  if (/[\s<>"'\\\x00-\x1f\x7f]/.test(candidate) || candidate.startsWith("//")) {
    console.warn("[proxy] Reject redirect_url with suspicious chars");
    return null;
  }

  let urlToParse = candidate;
  if (candidate.startsWith("/")) {
    urlToParse = baseUrl.replace(/\/$/, "") + candidate;
  }

  try {
    const baseOrigin = new URL(baseUrl).origin;
    const parsed = new URL(urlToParse, baseOrigin);

    const hostOk = ALLOWED_REDIRECT_HOSTS.some((h) => parsed.host === h);
    const protocolOk = parsed.protocol === "http:" || parsed.protocol === "https:";
    const sameOrigin = parsed.origin === baseOrigin;
    if (!(hostOk && protocolOk) && !sameOrigin) {
      console.warn("[proxy] Reject redirect_url disallowed host/protocol:", parsed.host, parsed.protocol);
      return null;
    }

    const nestedRedirect = parsed.searchParams.get("redirect_url");
    const nestedReturnBack = parsed.searchParams.get("returnBackUrl");
    const nestedAfterSignIn = parsed.searchParams.get("after_sign_in_url");
    const nestedSource = nestedRedirect ?? nestedReturnBack ?? nestedAfterSignIn;

    const isAuthSelf = isAuthPathLoop(parsed.pathname);
    if (isAuthSelf && nestedSource) {
      console.log(`[proxy] Unwrapping ${parsed.pathname}?redirect_url (depth=${depth}) -> recursive`);
      const inner = unwrapNestedRedirect(nestedSource, baseUrl, depth + 1);
      if (inner) return inner;
    }

    const safePath = parsed.pathname + parsed.search + parsed.hash;
    if (!safePath.startsWith("/") || safePath.startsWith("//")) {
      console.warn("[proxy] Reject non-relative or protocol-relative redirect path:", safePath);
      return null;
    }
    if (isAuthPathLoop(safePath)) {
      console.warn("[proxy] Reject final redirect pointing to auth page (loop):", safePath);
      return null;
    }
    return safePath;
  } catch (err) {
    console.warn("[proxy] Could not parse redirect_url as URL:", candidate);
    return null;
  }
}

function sanitizeRedirectUrl(raw: string | null | undefined, baseUrl: string): string {
  if (!raw) return '/dashboard'
  const unwrapped = unwrapNestedRedirect(raw, baseUrl);
  if (!unwrapped) {
    console.warn('[proxy] Falling back redirect_url -> /dashboard')
    return '/dashboard'
  }
  return unwrapped;
}

const middleware = clerkMiddleware(async (auth, req: NextRequest) => {
  const { userId, redirectToSignIn } = await auth()
  const pathname = req.nextUrl.pathname

  if (isProtectedRoute(req)) {
    if (!userId) {
      const protectedTarget = req.nextUrl.pathname + req.nextUrl.search
      const encoded = encodeURIComponent(protectedTarget)
      const signInUrl = new URL('/sign-in', req.url)
      signInUrl.searchParams.set('redirect_url', encoded)
      console.log(`[proxy] Protected route ${pathname}, unauthenticated -> sign-in redirect_url=${protectedTarget}`)
      return redirectToSignIn({ returnBackUrl: signInUrl.toString() }) ?? NextResponse.redirect(signInUrl)
    }
  }

  if (userId && isAuthRoute(req)) {
    const rawRedirect = req.nextUrl.searchParams.get('redirect_url')
    const safeRedirect = sanitizeRedirectUrl(rawRedirect, req.url)
    const redirectTarget = new URL(safeRedirect, req.url)
    console.log(`[proxy] Authenticated user on auth route ${pathname} -> ${safeRedirect}`)
    return NextResponse.redirect(redirectTarget)
  }

  return NextResponse.next()
})

export default middleware
export const proxy = middleware

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|logo-no-bg\\.svg|og-image\\.jpg|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/:path*',
  ],
}

