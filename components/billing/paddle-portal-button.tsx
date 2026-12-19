"use client";

import { useAuth } from "@clerk/nextjs";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { createApiClient } from "@/lib/api-client";

export function PaddlePortalButton() {
  const { getToken } = useAuth();
  const api = useMemo(() => createApiClient(getToken), [getToken]);
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openPortal() {
    setIsOpening(true);
    setError(null);
    try {
      const session = await api.billing.paddlePortal();
      window.location.assign(session.url);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not open billing management.",
      );
      setIsOpening(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button type="button" onClick={openPortal} disabled={isOpening}>
        {isOpening ? "Opening portal…" : "Manage billing"}
      </Button>
      {error && (
        <p role="alert" className="max-w-sm text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
