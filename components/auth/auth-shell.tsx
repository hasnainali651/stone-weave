"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import "@/styles/stoneweave.css";
import { SwLogo } from "@/components/stoneweave/brand";
import { createStarField } from "@/lib/stoneweave/starfield";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { buildAuthModeHref } from "./clerk-providers";

interface AuthShellProps {
  mode: "sign-in" | "sign-up" | "sso-callback";
  redirectUrl?: string;
  prefillEmail?: string;
  children: React.ReactNode;
}

const STUDIO_STEPS = [
  "01 Describe",
  "02 Generate",
  "03 Preview",
  "04 Export ZIP",
];

/**
 * Architectural split-plane shell for StoneWeave authentication routes.
 * Left plane: ambient night-horizon canvas + product proof.
 * Right plane: focused auth workspace.
 */
export function AuthShell({
  mode,
  redirectUrl,
  prefillEmail,
  children,
}: AuthShellProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const field = createStarField({
      canvas,
      getStage: () => 3,
      reducedMotion,
    });
    return () => field.destroy();
  }, [reducedMotion]);

  const signInHref = buildAuthModeHref("sign-in", redirectUrl, prefillEmail);
  const signUpHref = buildAuthModeHref("sign-up", redirectUrl, prefillEmail);

  return (
    <div className="sw-root">
      <div className="sw-auth-shell">
        <aside className="sw-auth-stage" aria-label="StoneWeave studio overview">
          <canvas
            ref={canvasRef}
            className="sw-auth-stage-canvas"
            aria-hidden="true"
          />
          <div className="sw-auth-stage-scrim" aria-hidden="true" />

          <div className="sw-auth-stage-top">
            <Link href="/" className="sw-logo">
              <SwLogo height={24} />
            </Link>
            <Link href="/pricing" className="sw-link sw-link--quiet">
              Pricing
            </Link>
          </div>

          <div className="sw-auth-stage-bottom">
            <div className="sw-auth-artifact">
              <div className="sw-auth-artifact-head">
                <span className="sw-auth-artifact-dot">Studio runtime</span>
                <span>Monaco + Sandpack</span>
              </div>
              <div className="sw-auth-artifact-prompt">
                &ldquo;Build a collaborative task workspace with live status filters and keyboard shortcuts.&rdquo;
              </div>
              <div className="sw-auth-artifact-meta">
                {STUDIO_STEPS.map((step) => (
                  <span key={step}>{step}</span>
                ))}
              </div>
            </div>

            <p className="sw-auth-stage-copy">
              One plain sentence becomes a full-stack web application you can run, inspect, rewind, and export.
            </p>
            <div className="sw-auth-stage-note">
              Standard React &amp; Next.js source · Zero runtime lock-in
            </div>
          </div>
        </aside>

        <main className="sw-auth-panel">
          <header className="sw-auth-panel-top">
            <Link href="/" className="sw-logo sw-auth-mobile-brand">
              <SwLogo height={24} />
            </Link>

            {mode !== "sso-callback" ? (
              <nav className="sw-auth-mode-nav" aria-label="Authentication mode">
                <Link
                  href={signInHref}
                  className="sw-auth-mode-link"
                  aria-current={mode === "sign-in" ? "page" : undefined}
                >
                  Sign in
                </Link>
                <Link
                  href={signUpHref}
                  className="sw-auth-mode-link"
                  aria-current={mode === "sign-up" ? "page" : undefined}
                >
                  Register
                </Link>
              </nav>
            ) : (
              <Link href="/sign-in" className="sw-link sw-link--quiet">
                ← Back to sign in
              </Link>
            )}
          </header>

          <div className="sw-auth-main">{children}</div>

          <footer className="sw-auth-panel-foot">
            <Link href="/" className="sw-link sw-link--quiet">
              ← Back to home
            </Link>
            <span>Secured by Clerk</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
