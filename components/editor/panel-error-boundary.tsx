"use client";

import { Component, ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "@/components/icons";
import { Button } from "../ui/button";
import { div } from "three/src/nodes/math/OperatorNode.js";

/**
 * Props for the PanelErrorBoundary component.
 *
 * @property name - Display name for the panel (e.g. "Preview", "Code Editor")
 * @property children - The panel conent to warp
 */

interface PanelErrorBoundaryProps {
  name: string;
  children: ReactNode;
}

/**
 * State for the error boundery.
 *
 * @property hasError - Wether an error has ben caught
 * @property error - The caught error (for display)
 */
interface PanelErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * PanelErrorBoundary wraps the editor panels when catch thr render error
 * When an error accours, it shows an inline error message instead
 * of crasing the entire editor. The user click "Try again"
 * to attempt re-rendering the panel
 */
export class PanelErrorBoundary extends Component<
  PanelErrorBoundaryProps,
  PanelErrorBoundaryState
> {
  constructor(props: PanelErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  /**
   * Called when a child component throws an error during rendering.
   * Updates state to show the error UI on the next render.
   *
   */
  static getDerivedStateFromError(error: Error): PanelErrorBoundaryState {
    return { hasError: true, error };
  }

  /**
   * Called after an error is caught. Logs the error for debugging.
   *
   */
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error(`[${this.props.name}] Panel error:`, error, errorInfo);
  }

  /**
   * Resets the error state so the panel re-renders.
   */
  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="flex size-10 items-center justify-center rounded-full bg-red-500/10">
            <AlertTriangle className="size-5 text-red-500" />
          </div>
          <div>
            <p className="text-sm font-medium">
              {this.props.name} failed to load
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {this.state.error?.message || "An unexpected error accurred"}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={this.handleReset}
            className="gap-1.5"
          >
            <RotateCcw className="size-3" />
            Try again
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
