"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";

export function Footer() {
  return (
    <footer className="border-t border-border/40 bg-background py-12 text-xs text-muted-foreground">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-12">
          {/* Brand Info with larger official logo */}
          <div className="md:col-span-5 space-y-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="size-8 flex items-center justify-center shrink-0">
                <Image
                  src="/logo-no-bg.svg"
                  alt="StoneWeave"
                  width={32}
                  height={32}
                  className="size-7 hidden dark:block object-contain"
                />
                <Image
                  src="/logo-no-bg-black.svg"
                  alt="StoneWeave"
                  width={32}
                  height={32}
                  className="size-7 block dark:hidden object-contain"
                />
              </div>
              <span className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                StoneWeave
              </span>
            </Link>
            <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
              Autonomous AI web application builder. Transform natural language prompts
              into production-ready full-stack applications with instant in-browser runtime preview.
            </p>
          </div>

          {/* Links Column 1: Product */}
          <div className="md:col-span-3 space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-foreground font-semibold">
              Platform
            </div>
            <ul className="space-y-2">
              <li>
                <Link href="/pricing" className="hover:text-foreground transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-foreground transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <a href="#features" className="hover:text-foreground transition-colors">
                  Features
                </a>
              </li>
            </ul>
          </div>

          {/* Links Column 2: Legal & Foundation */}
          <div className="md:col-span-4 space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-foreground font-semibold">
              Engineered for Quality
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Generated applications run on standard React 19, Next.js 16, and Tailwind CSS.
              Export complete source code with zero proprietary lock-in.
            </p>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-6 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px]">
          <div>
            © {new Date().getFullYear()} StoneWeave. All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <Link href="/pricing" className="hover:text-foreground transition-colors">
              Pricing
            </Link>
            <Link href="/sign-in" className="hover:text-foreground transition-colors">
              Sign In
            </Link>
            <Link href="/sign-up" className="hover:text-foreground transition-colors">
              Register
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
