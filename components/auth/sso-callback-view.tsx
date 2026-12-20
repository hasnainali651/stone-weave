"use client";

import React, { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HandleSSOCallback } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";
import { AuthShell } from "./auth-shell";
import { buildAuthModeHref } from "./clerk-providers";
import { sanitizeAndValidateRedirectUrl } from "@/lib/utils";

function SsoCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectUrl = useMemo(() => {
    const raw = searchParams?.get("redirect_url");
    return sanitizeAndValidateRedirectUrl(raw);
  }, [searchParams]);

  const target = redirectUrl ?? "/dashboard";

  return (
    <AuthShell mode="sso-callback" redirectUrl={redirectUrl}>
      <div className="sw-auth-header">
        <h1 className="sw-auth-h1">Completing sign-in</h1>
        <p className="sw-auth-sub">
          Verifying your session with Clerk and preparing your workspace.
        </p>
      </div>

      <div
        className="sw-auth-alert sw-auth-alert--info"
        role="status"
        aria-live="polite"
      >
        <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin" aria-hidden="true" />
        <span>Redirecting you to StoneWeave…</span>
      </div>

      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => {
          const destination = decorateUrl(target);
          if (destination.startsWith("http")) {
            window.location.href = destination;
            return;
          }
          router.replace(destination);
        }}
        navigateToSignIn={() => {
          router.replace(buildAuthModeHref("sign-in", redirectUrl));
        }}
        navigateToSignUp={() => {
          router.replace(buildAuthModeHref("sign-up", redirectUrl));
        }}
      />
    </AuthShell>
  );
}

export function SsoCallbackView() {
  return (
    <React.Suspense fallback={null}>
      <SsoCallbackInner />
    </React.Suspense>
  );
}
