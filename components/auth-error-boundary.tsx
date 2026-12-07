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
        <div className="flex min-h-[400px] w-full max-w-md flex-col items-center justify-center gap-4 rounded-lg border border-border bg-zinc-900/50 p-8 text-center backdrop-blur">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
            <AlertTriangle size={24} className="text-red-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">
              Something went wrong
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {this.state.error?.message ??
                `Failed to load the ${this.props.pageType.replace('-', ' ')} page. The URL parameters may be malformed.`}
            </p>
          </div>
          <div className="mt-2 flex gap-3">
            <Button variant="outline" size="sm" onClick={this.handleRetry}>
              Try Again
            </Button>
            <Button size="sm" onClick={this.handleReset}>
              Reset {this.props.pageType === "sign-in" ? "Sign In" : "Sign Up"}
            </Button>
          </div>
          {this.state.error?.stack && (
            <details className="mt-4 w-full text-left">
              <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                Technical details
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto rounded bg-black/40 p-3 text-[10px] leading-relaxed text-zinc-400">
                {this.state.error.stack}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
