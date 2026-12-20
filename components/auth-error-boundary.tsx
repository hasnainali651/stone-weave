"use client";

import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "@/components/icons";

interface AuthErrorBoundaryProps {
  children: ReactNode;
  pageType: "sign-in" | "sign-up";
}

interface AuthErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class AuthErrorBoundary extends Component<
  AuthErrorBoundaryProps,
  AuthErrorBoundaryState
> {
  constructor(props: AuthErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): AuthErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(`[AuthErrorBoundary:${this.props.pageType}] Caught render error:`, {
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      timestamp: new Date().toISOString(),
      pageType: this.props.pageType,
    });
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
    if (typeof window !== "undefined") {
      const base = this.props.pageType === "sign-in" ? "/sign-in" : "/sign-up";
      console.log(`[AuthErrorBoundary:${this.props.pageType}] Resetting and navigating to ${base}`);
      window.location.href = base;
    }
  };

  handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[#0a0a0a] p-6 text-[#f2f2f2]">
          <div className="flex w-full max-w-md flex-col gap-5 border border-white/15 bg-[#111113] p-8">
            <div className="flex h-11 w-11 items-center justify-center border border-[#ff6b6b]/40 bg-[#93000a]/25">
              <AlertTriangle size={22} className="text-[#ffb4ab]" />
            </div>
            <div>
              <h2 className="text-xl font-medium tracking-tight text-[#f2f2f2]">
                Something went wrong
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#8c8c8c]">
                {this.state.error?.message ??
                  `Failed to load the ${this.props.pageType.replace("-", " ")} page. The URL parameters may be malformed.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                size="sm"
                className="rounded-none border-white/25 bg-transparent text-[#f2f2f2] hover:bg-white/10"
                onClick={this.handleRetry}
              >
                Try Again
              </Button>
              <Button
                size="sm"
                className="rounded-none bg-white text-[#0a0a0a] hover:bg-[#e5e5e5]"
                onClick={this.handleReset}
              >
                Reset {this.props.pageType === "sign-in" ? "Sign In" : "Sign Up"}
              </Button>
            </div>
            {this.state.error?.stack && (
              <details className="mt-1 w-full border-t border-white/10 pt-3 text-left">
                <summary className="cursor-pointer font-mono text-xs uppercase tracking-wider text-[#8c8c8c] hover:text-[#f2f2f2]">
                  Technical details
                </summary>
                <pre className="mt-2 max-h-40 overflow-auto border border-white/10 bg-black/50 p-3 font-mono text-[11px] leading-relaxed text-[#8c8c8c]">
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
