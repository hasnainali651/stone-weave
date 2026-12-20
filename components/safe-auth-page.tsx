"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AuthErrorBoundary } from "./auth-error-boundary";
import { CustomAuthForm } from "./auth/custom-auth-form";
import { SsoCallbackView } from "./auth/sso-callback-view";
import { sanitizeAndValidateRedirectUrl } from "@/lib/utils";

type AuthPageType = "sign-in" | "sign-up";

interface SafeAuthPageProps {
  type: AuthPageType;
  rawRedirectUrl?: string | null;
}

function AuthPageContent({ type, rawRedirectUrl }: SafeAuthPageProps) {
  const initLoggedRef = useRef(false);
  const { userId, isLoaded: authLoaded } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isSsoCallbackSubroute = Boolean(pathname?.endsWith("/sso-callback"));

  const redirectUrl = useMemo(() => {
    const urlParam = searchParams?.get("redirect_url");
    const candidate = urlParam ?? rawRedirectUrl;
    return sanitizeAndValidateRedirectUrl(candidate);
  }, [rawRedirectUrl, searchParams]);

  useEffect(() => {
    if (!authLoaded || isSsoCallbackSubroute) return;
    if (!userId) return;
    const target = redirectUrl ?? "/dashboard";
    console.warn(
      `[SafeAuthPage:${type}] Client-side guard intercepted signed-in user (userId=${userId.slice(0, 8)}…). Redirecting to ${target} to prevent Clerk "already authenticated" warning.`,
    );
    router.replace(target);
  }, [userId, authLoaded, redirectUrl, router, type, isSsoCallbackSubroute]);

  useEffect(() => {
    if (initLoggedRef.current) return;
    initLoggedRef.current = true;
    console.log(
      `[SafeAuthPage:${type}] Initialized | raw=${rawRedirectUrl ?? "none"} | resolved=${redirectUrl ?? "default env var"} | authLoaded=${authLoaded} userId=${userId ? "signed-in" : "guest"}`,
    );
  }, [type, redirectUrl, rawRedirectUrl, authLoaded, userId]);

  if (isSsoCallbackSubroute) {
    return <SsoCallbackView />;
  }

  if (authLoaded && userId) {
    return null;
  }

  return <CustomAuthForm type={type} redirectUrl={redirectUrl} />;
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
