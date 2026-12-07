"use client";

import React from "react";
import { ThemeProvider } from "./them-provider";
import { StoreProvider } from "@/lib/store/StoreProvider";
import { AppErrorBanner } from "@/components/ui/app-error-banner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <ThemeProvider>
        {children}
        <AppErrorBanner />
      </ThemeProvider>
    </StoreProvider>
  );
}
