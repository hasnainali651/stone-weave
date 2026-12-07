"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { SignIn, SignUp } from "@clerk/nextjs";
import { AuthErrorBoundary } from "./auth-error-boundary";
import { sanitizeAndValidateRedirectUrl } from "@/lib/utils";
import { useAuth } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";

type AuthPageType = "sign-in" | "sign-up";

interface SafeAuthPageProps {
  type: AuthPageType;
  rawRedirectUrl?: string | null;
}

function AuthPageContent({ type, rawRedirectUrl }: SafeAuthPageProps) {
  const initLoggedRef = useRef(false);
  const { userId, isLoaded: authLoaded } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectUrl = useMemo(() => {
    const urlParam = searchParams?.get("redirect_url");
    const candidate = urlParam ?? rawRedirectUrl;
    return sanitizeAndValidateRedirectUrl(candidate);
  }, [rawRedirectUrl, searchParams]);

  useEffect(() => {
    if (!authLoaded) return;
    if (!userId) return;
    const target = redirectUrl ?? "/dashboard";
    console.warn(
      `[SafeAuthPage:${type}] Client-side guard intercepted signed-in user (userId=${userId.slice(0, 8)}…). Redirecting to ${target} to prevent Clerk "already authenticated" warning.`,
    );
    router.replace(target);
  }, [userId, authLoaded, redirectUrl, router, type]);

  useEffect(() => {
    if (initLoggedRef.current) return;
    initLoggedRef.current = true;
    console.log(`[SafeAuthPage:${type}] Initialized | raw=${rawRedirectUrl ?? 'none'} | resolved=${redirectUrl ?? 'default env var'} | authLoaded=${authLoaded} userId=${userId ? 'signed-in' : 'guest'}`);
  }, [type, redirectUrl, rawRedirectUrl, authLoaded, userId]);

  if (authLoaded && userId) {
    return null;
  }

  if (type === "sign-in") {
    const signInProps = redirectUrl
      ? { forceRedirectUrl: redirectUrl, signInFallbackRedirectUrl: "/dashboard" }
      : { signInFallbackRedirectUrl: "/dashboard" };
    return <SignIn {...signInProps} />;
  }

  const signUpProps = redirectUrl
    ? { forceRedirectUrl: redirectUrl, signUpFallbackRedirectUrl: "/dashboard" }
    : { signUpFallbackRedirectUrl: "/dashboard" };
  return <SignUp {...signUpProps} />;
}

export function SafeAuthPage({ type, rawRedirectUrl }: SafeAuthPageProps) {
  return (
    <AuthErrorBoundary pageType={type}>
      <React.Suspense fallback={null}>
        <AuthPageContent type={type} rawRedirectUrl={rawRedirectUrl} />
      </React.Suspense>
    </AuthErrorBoundary>
  );
}
