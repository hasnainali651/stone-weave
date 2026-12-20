"use client";

import React, { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "@/components/icons";

interface AuthRouteGroupErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AuthRouteGroupError({ error, reset }: AuthRouteGroupErrorProps) {
  useEffect(() => {
    console.error(`[AuthError:error.tsx] Caught error in auth route group:`, {
      message: error.message,
      name: error.name,
      stack: error.stack,
      digest: error.digest,
      timestamp: new Date().toISOString(),
      path: typeof window !== "undefined" ? window.location.href : "unknown",
    });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] p-6 text-[#f2f2f2]">
      <div className="w-full max-w-md border border-white/15 bg-[#111113] p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center border border-[#ff6b6b]/40 bg-[#93000a]/25">
          <AlertTriangle size={24} className="text-[#ffb4ab]" />
        </div>
        <h1 className="text-xl font-medium tracking-tight text-[#f2f2f2]">
          Unable to load authentication page
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#8c8c8c]">
          An error occurred while rendering this page. This may be caused by a malformed
          redirect URL or a temporary loading issue.
        </p>
        {error.message && (
          <div className="mt-4 border border-white/10 bg-black/40 p-3 text-left">
            <p className="font-mono text-xs text-[#8c8c8c]">
              {error.message}
            </p>
          </div>
        )}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button
            variant="outline"
            className="rounded-none border-white/25 bg-transparent text-[#f2f2f2] hover:bg-white/10"
            onClick={() => reset()}
          >
            Try Again
          </Button>
          <Button
            className="rounded-none bg-white text-[#0a0a0a] hover:bg-[#e5e5e5]"
            onClick={() => {
              if (typeof window !== "undefined") {
                console.log(`[AuthError] Hard navigating to /sign-in`);
                window.location.href = "/sign-in";
              }
            }}
          >
            Go to Sign In
          </Button>
        </div>
      </div>
    </div>
  );
}
