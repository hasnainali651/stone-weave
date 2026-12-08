"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Show } from "@clerk/nextjs";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-md transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Brand Logo & Wordmark - scaled up for better prominence */}
        <Link
          href="/"
          className="flex items-center gap-2.5 group transition-opacity hover:opacity-90"
        >
          <div className="size-8 flex items-center justify-center shrink-0">
            <Image
              src="/logo-no-bg.svg"
              alt="StoneWeave"
              width={32}
              height={32}
              className="size-7 hidden dark:block object-contain"
              priority
            />
            <Image
              src="/logo-no-bg-black.svg"
              alt="StoneWeave"
              width={32}
              height={32}
              className="size-7 block dark:hidden object-contain"
              priority
            />
          </div>
          <span className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
            StoneWeave
          </span>
        </Link>

        {/* Right side navigation & auth (clearly separated, not mixed together) */}
        <div className="flex items-center gap-4">
          {/* Standalone navigation link */}
          <Link
            href="/pricing"
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Pricing
          </Link>

          {/* Visual Divider between navigation and auth actions */}
          <div
            className="h-3.5 w-px bg-border/60"
            aria-hidden="true"
          />

          {/* Authentication actions */}
          <div className="flex items-center gap-2.5">
            <Show when="signed-out">
              <Link
                href="/sign-in"
                className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex items-center justify-center h-8 px-3.5 text-xs font-medium rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors shadow-xs active:scale-[0.98]"
              >
                Register
              </Link>
            </Show>

            <Show when="signed-in">
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center h-8 px-3.5 text-xs font-medium rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors shadow-xs active:scale-[0.98]"
              >
                Dashboard
              </Link>
            </Show>
          </div>
        </div>
      </div>
    </header>
  );
}
