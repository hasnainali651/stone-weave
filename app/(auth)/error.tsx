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
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-6">
      <div className="w-full max-w-md rounded-lg border border-border bg-zinc-900/80 p-8 text-center shadow-2xl backdrop-blur">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10">
          <AlertTriangle size={28} className="text-red-500" />
        </div>
        <h1 className="text-xl font-semibold text-white">
          Unable to load authentication page
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          An error occurred while rendering this page. This may be caused by a malformed
          redirect URL or a temporary loading issue.
        </p>
        {error.message && (
          <div className="mt-4 rounded border border-border bg-black/30 p-3 text-left">
            <p className="text-xs font-mono text-zinc-400">
              {error.message}
            </p>
          </div>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button variant="outline" onClick={() => reset()}>
            Try Again
          </Button>
          <Button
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
